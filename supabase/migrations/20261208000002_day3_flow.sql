-- Day 3: packing, notifications, hold release, wait estimates and live inventory.

-- Release expired priority holds and immediately offer those items to the oldest
-- matching P3 request. P1/P2 requests can already reserve held items at submit time.
create function public.release_holds()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  it public.uniform_items;
  req public.requests;
  need jsonb;
  released int := 0;
begin
  for it in
    update public.uniform_items
       set priority_hold_until = null
     where status = 'available'
       and priority_hold_until is not null
       and priority_hold_until <= now()
     returning *
  loop
    released := released + 1;
    for req in
      select r.* from public.requests r
       where r.status in ('open', 'partially_filled')
         and r.priority_tier = 'P3'
       order by r.created_at
       for update skip locked
    loop
      for need in select * from jsonb_array_elements(req.needs)
      loop
        if public.item_fits(it, need) and public.need_remaining(req.id, need) > 0 then
          perform public.reserve_item(req.id, it.id,
            format('Priority hold ended; waitlist request from %s',
              to_char(req.created_at at time zone 'Asia/Singapore', 'DD Mon HH24:MI')));
          perform public.refresh_request_status(req.id);
          insert into public.notifications (user_id, message, link)
          select c.family_id,
                 format('Good news: a %s you were waiting for has been reserved for %s.',
                   replace(it.item_type::text, '_', ' '), c.nickname),
                 '/requests/' || req.id
            from public.children c where c.id = req.child_id;
          exit;
        end if;
      end loop;
      exit when it.status = 'reserved';
      select * into it from public.uniform_items where id = it.id;
      exit when it.status = 'reserved';
    end loop;
  end loop;
  return released;
end;
$$;

-- Staff pack every currently reserved item in a request as one batch.
create function public.mark_request_ready(p_request uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  req public.requests;
  changed int;
begin
  if not public.is_staff() then
    raise exception 'only hub staff can mark items ready' using errcode = '42501';
  end if;

  select * into req from public.requests where id = p_request for update;
  if req.id is null then raise exception 'request not found'; end if;

  update public.reservations
     set status = 'ready',
         pickup_by = case when req.fulfilment = 'collect' then current_date + 7 else null end
   where request_id = p_request and status = 'reserved';
  get diagnostics changed = row_count;
  if changed = 0 then return 0; end if;

  insert into public.notifications (user_id, message, link)
  select c.family_id,
         case when req.fulfilment = 'collect'
              then format('Your uniforms for %s are ready to collect.', c.nickname)
              else format('Your uniforms for %s are packed and ready for delivery.', c.nickname)
          end,
         '/requests/' || req.id
    from public.children c where c.id = req.child_id;
  return changed;
end;
$$;

-- Daily reminder, idempotent even if the job is run more than once.
create function public.notify_expiring_reservations()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare inserted int;
begin
  insert into public.notifications (user_id, message, link)
  select distinct c.family_id,
         format('Reminder: collect %s''s uniforms by %s.', c.nickname,
           to_char(r.pickup_by, 'DD Mon')),
         '/requests/' || q.id
    from public.reservations r
    join public.requests q on q.id = r.request_id
    join public.children c on c.id = q.child_id
   where r.status = 'ready'
     and r.pickup_by = current_date + 2
     and not exists (
       select 1 from public.notifications n
        where n.user_id = c.family_id
          and n.link = '/requests/' || q.id
          and n.message = format('Reminder: collect %s''s uniforms by %s.', c.nickname,
            to_char(r.pickup_by, 'DD Mon'))
     );
  get diagnostics inserted = row_count;
  return inserted;
end;
$$;

-- Calculated, explainable estimate for each unmet request line.
create function public.wait_estimate(p_request uuid)
returns table (
  item_type public.item_type,
  size_rank int,
  qty_needed int,
  queue_ahead int,
  inflow_per_week numeric,
  estimate text,
  reason text,
  confidence text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  req public.requests;
  need jsonb;
  remaining int;
  ahead int;
  inflow_count int;
  rate numeric;
  weeks numeric;
begin
  select r.* into req
    from public.requests r
    join public.children c on c.id = r.child_id
   where r.id = p_request
     and (c.family_id = auth.uid() or public.is_staff());
  if req.id is null then raise exception 'request not found' using errcode = '42501'; end if;

  for need in select * from jsonb_array_elements(req.needs)
  loop
    remaining := public.need_remaining(req.id, need);
    if remaining <= 0 then continue; end if;

    select coalesce(sum(public.need_remaining(other.id, other_need)), 0)::int into ahead
      from public.requests other
      cross join lateral jsonb_array_elements(other.needs) other_need
     where other.id <> req.id
       and other.status in ('open', 'partially_filled')
       and (other.priority_tier < req.priority_tier
            or (other.priority_tier = req.priority_tier and other.created_at < req.created_at))
       and other_need->>'item_type' = need->>'item_type'
       and coalesce(other_need->>'school_id', '') = coalesce(need->>'school_id', '')
       and other_need->>'gender' = need->>'gender'
       and (other_need->>'size_rank')::int = (need->>'size_rank')::int;

    select count(*)::int into inflow_count
      from public.uniform_items i
     where i.confirmed_at >= now() - interval '28 days'
       and i.item_type = (need->>'item_type')::public.item_type
       and i.school_id is not distinct from nullif(need->>'school_id', '')::uuid
       and (i.gender = 'unisex' or i.gender = (need->>'gender')::public.gender_fit)
       and (i.size_rank = 0 or i.size_rank = (need->>'size_rank')::int);

    rate := greatest(inflow_count::numeric / 4, 0.25);
    weeks := (ahead + remaining)::numeric / rate;

    item_type := (need->>'item_type')::public.item_type;
    size_rank := (need->>'size_rank')::int;
    qty_needed := remaining;
    queue_ahead := ahead;
    inflow_per_week := round(rate, 2);
    estimate := case
      when weeks > 6 then 'more than 6 weeks'
      else greatest(1, floor(weeks)::int) || '–' || greatest(1, ceil(weeks * 1.5)::int) || ' weeks'
    end;
    reason := format('%s item(s) ahead; about %s matching donation(s) arrive each week', ahead, round(rate, 2));
    confidence := case when inflow_count < 5 then 'low' else 'normal' end;
    return next;
  end loop;
end;
$$;

revoke execute on function public.release_holds(), public.notify_expiring_reservations() from public, anon, authenticated;
grant execute on function public.release_holds(), public.notify_expiring_reservations() to service_role;
revoke execute on function public.mark_request_ready(uuid) from public, anon;
grant execute on function public.mark_request_ready(uuid) to authenticated;
revoke execute on function public.wait_estimate(uuid) from public, anon;
grant execute on function public.wait_estimate(uuid) to authenticated;

-- Supabase Realtime needs the table in its publication.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'uniform_items'
  ) then
    alter publication supabase_realtime add table public.uniform_items;
  end if;
end $$;

-- Local and hosted Supabase include pg_cron. Keep migration usable in stripped-down
-- Postgres test environments where the extension files aren't installed.
do $$
begin
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron extension unavailable: %', sqlerrm;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('passdown-release-holds', '0 * * * *', 'select public.release_holds()');
    perform cron.schedule('passdown-expiry-reminders', '0 9 * * *', 'select public.notify_expiring_reservations()');
  end if;
exception when others then
  raise notice 'pg_cron scheduling skipped: %', sqlerrm;
end $$;
