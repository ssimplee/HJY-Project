-- Day 4 operations: collection/delivery handover, expiry, stock gaps and impact totals.

-- Keep the history of expired/cancelled reservations while allowing the item to
-- be reserved again. Only one active reservation may exist for an item.
alter table public.reservations drop constraint if exists reservations_item_id_key;
create unique index reservations_active_item_unique on public.reservations (item_id)
  where status not in ('expired', 'cancelled');

create function public.finish_request_if_complete(p_request uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.reservations
     where request_id = p_request and status in ('reserved', 'ready', 'dispatched')
  ) and not exists (
    select 1 from public.requests r, jsonb_array_elements(r.needs) n
     where r.id = p_request and public.need_remaining(r.id, n) > 0
  ) then
    update public.requests set status = 'completed' where id = p_request;
  end if;
end;
$$;

create function public.collect_request(p_request uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare changed int;
begin
  if not public.is_staff() then raise exception 'only hub staff can hand over items' using errcode = '42501'; end if;
  if not exists (select 1 from public.requests where id = p_request and fulfilment = 'collect') then
    raise exception 'collection request not found';
  end if;
  with moved as (
    update public.reservations set status = 'collected'
     where request_id = p_request and status = 'ready'
     returning item_id
  )
  update public.uniform_items set status = 'collected' where id in (select item_id from moved);
  get diagnostics changed = row_count;
  perform public.finish_request_if_complete(p_request);
  return changed;
end;
$$;

create function public.dispatch_request(p_request uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare changed int;
begin
  if not public.is_staff() then raise exception 'only hub staff can dispatch items' using errcode = '42501'; end if;
  if not exists (select 1 from public.requests where id = p_request and fulfilment = 'deliver') then
    raise exception 'delivery request not found';
  end if;
  update public.reservations set status = 'dispatched'
   where request_id = p_request and status = 'ready';
  get diagnostics changed = row_count;
  if changed > 0 then
    insert into public.notifications (user_id, message, link)
    select c.family_id, format('%s''s uniforms are out for delivery.', c.nickname), '/requests/' || r.id
      from public.requests r join public.children c on c.id = r.child_id where r.id = p_request;
  end if;
  return changed;
end;
$$;

create function public.deliver_request(p_request uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare changed int;
begin
  if not public.is_staff() then raise exception 'only hub staff can complete delivery' using errcode = '42501'; end if;
  if not exists (select 1 from public.requests where id = p_request and fulfilment = 'deliver') then
    raise exception 'delivery request not found';
  end if;
  with moved as (
    update public.reservations set status = 'delivered'
     where request_id = p_request and status = 'dispatched'
     returning item_id
  )
  update public.uniform_items set status = 'delivered' where id in (select item_id from moved);
  get diagnostics changed = row_count;
  if changed > 0 then
    perform public.finish_request_if_complete(p_request);
    update public.requests set delivery_address = null where id = p_request and status = 'completed';
    insert into public.notifications (user_id, message, link)
    select c.family_id, format('%s''s uniforms were delivered.', c.nickname), '/requests/' || r.id
      from public.requests r join public.children c on c.id = r.child_id where r.id = p_request;
  end if;
  return changed;
end;
$$;

-- Expire missed collections, return each item to the priority-ordered waitlist,
-- and leave it available when nobody is waiting.
create function public.expire_reservations()
returns int language plpgsql security definer set search_path = '' as $$
declare
  expired record;
  it public.uniform_items;
  req public.requests;
  need jsonb;
  changed int := 0;
  matched boolean;
begin
  for expired in
    update public.reservations
       set status = 'expired'
     where status = 'ready' and pickup_by < current_date
     returning request_id, item_id
  loop
    changed := changed + 1;
    update public.uniform_items set status = 'available', priority_hold_until = null
     where id = expired.item_id returning * into it;
    perform public.refresh_request_status(expired.request_id);
    matched := false;
    for req in
      select * from public.requests
       where status in ('open', 'partially_filled') and id <> expired.request_id
       order by priority_tier, created_at for update skip locked
    loop
      for need in select * from jsonb_array_elements(req.needs)
      loop
        if public.item_fits(it, need) and public.need_remaining(req.id, need) > 0 then
          perform public.reserve_item(req.id, it.id, format('Waitlist after an uncollected reservation expired'));
          perform public.refresh_request_status(req.id);
          insert into public.notifications (user_id, message, link)
          select c.family_id, format('Good news: a %s is now reserved for %s.', replace(it.item_type::text, '_', ' '), c.nickname), '/requests/' || req.id
            from public.children c where c.id = req.child_id;
          matched := true;
          exit;
        end if;
      end loop;
      exit when matched;
    end loop;
    insert into public.notifications (user_id, message, link)
    select c.family_id, format('%s''s collection expired. Contact the hub if you still need help.', c.nickname), '/requests/' || r.id
      from public.requests r join public.children c on c.id = r.child_id where r.id = expired.request_id;
  end loop;
  return changed;
end;
$$;

revoke execute on function public.finish_request_if_complete(uuid), public.expire_reservations() from public, anon, authenticated;
grant execute on function public.expire_reservations() to service_role;
revoke execute on function public.collect_request(uuid), public.dispatch_request(uuid), public.deliver_request(uuid) from public, anon;
grant execute on function public.collect_request(uuid), public.dispatch_request(uuid), public.deliver_request(uuid) to authenticated;

-- Definer view is required because need_remaining() is deliberately not executable
-- by clients. The explicit is_staff() predicate prevents family access.
create view public.stock_gaps as
with demand as (
  select c.school_id, s.name as school_name,
         (n->>'item_type')::public.item_type as item_type,
         (n->>'gender')::public.gender_fit as gender,
         (n->>'size_rank')::int as size_rank,
         sum(greatest(0, (n->>'qty')::int - (
           select count(*)::int from public.reservations rv
           join public.uniform_items ri on ri.id = rv.item_id
            where rv.request_id = r.id and rv.status not in ('expired', 'cancelled')
              and ri.item_type = (n->>'item_type')::public.item_type
              and ri.school_id is not distinct from nullif(n->>'school_id', '')::uuid
         )))::int as qty_waiting
    from public.requests r
    join public.children c on c.id = r.child_id
    join public.schools s on s.id = c.school_id
    cross join lateral jsonb_array_elements(r.needs) n
   where r.status in ('open', 'partially_filled') and public.is_staff()
   group by c.school_id, s.name, n->>'item_type', n->>'gender', n->>'size_rank'
)
select d.*,
       (select count(*)::int from public.uniform_items i
         where i.status = 'available'
           and i.school_id is not distinct from d.school_id
           and i.item_type = d.item_type
           and (i.gender = 'unisex' or i.gender = d.gender)
           and (i.size_rank = 0 or i.size_rank = d.size_rank)) as available
  from demand d
 where d.qty_waiting > 0
   and not exists (
     select 1 from public.uniform_items i
      where i.status = 'available'
        and i.school_id is not distinct from d.school_id
        and i.item_type = d.item_type
        and (i.gender = 'unisex' or i.gender = d.gender)
        and (i.size_rank = 0 or i.size_rank = d.size_rank)
   );

create view public.impact_metrics with (security_invoker = true) as
select
  (select count(*)::int from public.uniform_items where confirmed_at is not null) as items_received,
  (select count(*)::int from public.reservations where status in ('collected', 'delivered')) as items_given_out,
  (select count(distinct c.family_id)::int from public.reservations rv join public.requests r on r.id = rv.request_id join public.children c on c.id = r.child_id where rv.status in ('collected', 'delivered')) as families_served,
  (select count(distinct c.family_id)::int from public.reservations rv join public.requests r on r.id = rv.request_id join public.children c on c.id = r.child_id where rv.status in ('collected', 'delivered') and r.priority_tier in ('P1','P2')) as priority_families_served
where public.is_staff();

revoke all on public.stock_gaps, public.impact_metrics from anon;
grant select on public.stock_gaps, public.impact_metrics to authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('passdown-expire-reservations', '15 0 * * *', 'select public.expire_reservations()');
  end if;
exception when others then
  raise notice 'expiry cron scheduling skipped: %', sqlerrm;
end $$;
