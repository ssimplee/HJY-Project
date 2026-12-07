-- Allocation rules (design-specs §7). Rule-based and explainable: AI never decides who gets what.
-- A request's `needs` is a JSON array of
--   {"item_type", "gender", "school_id" (null = general item), "size_rank", "qty", "size_up"}
-- (built and validated by lib/presets.ts).

-- Does this item fit this need? (same rules as lib/sizes.ts sizeFits)
create function public.item_fits(i public.uniform_items, need jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select i.item_type = (need->>'item_type')::public.item_type
     and i.school_id is not distinct from nullif(need->>'school_id', '')::uuid
     and (i.gender = 'unisex' or i.gender = (need->>'gender')::public.gender_fit)
     and (
       i.size_rank = 0 or (need->>'size_rank')::int = 0
       or i.size_rank = (need->>'size_rank')::int
       or (coalesce((need->>'size_up')::boolean, false) and i.size_rank = (need->>'size_rank')::int + 1)
     );
$$;

-- How many of this need are still not reserved.
create function public.need_remaining(p_request uuid, need jsonb)
returns int language sql stable security definer set search_path = '' as $$
  select greatest(0, (need->>'qty')::int - (
    select count(*)::int from public.reservations r
    join public.uniform_items i on i.id = r.item_id
    where r.request_id = p_request
      and r.status not in ('expired', 'cancelled')
      and i.item_type = (need->>'item_type')::public.item_type
      and i.school_id is not distinct from nullif(need->>'school_id', '')::uuid
  ));
$$;

create function public.refresh_request_status(p_request uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  req public.requests;
  remaining int;
  reserved int;
begin
  select * into req from public.requests where id = p_request;
  if req.status not in ('open', 'partially_filled', 'filled') then return; end if;
  select coalesce(sum(public.need_remaining(p_request, n)), 0) into remaining
    from jsonb_array_elements(req.needs) n;
  select count(*) into reserved from public.reservations
    where request_id = p_request and status not in ('expired', 'cancelled');
  update public.requests
     set status = case when remaining = 0 then 'filled'
                       when reserved > 0 then 'partially_filled'
                       else 'open' end::public.request_status
   where id = p_request;
end;
$$;

create function public.reserve_item(p_request uuid, p_item uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.reservations (request_id, item_id, hub_id, reason)
  select p_request, i.id, i.hub_id, p_reason from public.uniform_items i where i.id = p_item;
  update public.uniform_items set status = 'reserved', priority_hold_until = null where id = p_item;
end;
$$;

-- FR-40: on submit, reserve whatever is in stock now; the rest waits (FR-41).
-- Held items (FR-44) are only available to P1/P2 until the hold ends.
create function public.allocate_request(p_request uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  req public.requests;
  need jsonb;
  item_id uuid;
  reserved int := 0;
begin
  select * into req from public.requests where id = p_request for update;
  if req.id is null then raise exception 'request % not found', p_request; end if;

  for need in select * from jsonb_array_elements(req.needs) loop
    for item_id in
      select i.id from public.uniform_items i
      where i.status = 'available'
        and public.item_fits(i, need)
        and (i.priority_hold_until is null or i.priority_hold_until <= now() or req.priority_tier in ('P1', 'P2'))
      order by i.condition, i.size_rank, i.confirmed_at
      limit public.need_remaining(p_request, need)
      for update skip locked                       -- two families can never get the same item
    loop
      perform public.reserve_item(p_request, item_id, 'In stock at request time');
      reserved := reserved + 1;
    end loop;
  end loop;

  if req.fulfilment = 'collect' and req.collection_code is null then
    update public.requests
       set collection_code = 'PD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
     where id = p_request;
  end if;
  perform public.refresh_request_status(p_request);
  return reserved;
end;
$$;

-- FR-41/44: staff confirm a scanned item. Waitlist first (P1 > P2 > P3, then oldest request);
-- if nobody is waiting and the size is scarce, hold it 48h for priority families; else it's available.
create function public.confirm_item(p_item uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  it public.uniform_items;
  req public.requests;
  need jsonb;
  demand int;
  supply int;
begin
  if not public.is_staff() then
    raise exception 'only hub staff can confirm items' using errcode = '42501';
  end if;

  update public.uniform_items set status = 'available', confirmed_at = now()
   where id = p_item and status = 'pending_review'
   returning * into it;
  if it.id is null then raise exception 'item is not waiting for review' using errcode = 'P0001'; end if;

  for req in
    select r.* from public.requests r
    where r.status in ('open', 'partially_filled')
    order by r.priority_tier, r.created_at
    for update skip locked
  loop
    for need in select * from jsonb_array_elements(req.needs) loop
      if public.item_fits(it, need) and public.need_remaining(req.id, need) > 0 then
        perform public.reserve_item(req.id, it.id, format('Waitlist: %s, requested %s',
          req.priority_tier, to_char(req.created_at at time zone 'Asia/Singapore', 'DD Mon HH24:MI')));
        perform public.refresh_request_status(req.id);
        insert into public.notifications (user_id, message, link)
        select c.family_id,
               format('Good news: a %s you were waiting for has been reserved for %s.', replace(it.item_type::text, '_', ' '), c.nickname),
               '/requests/' || req.id
        from public.children c where c.id = req.child_id;
        return 'reserved';
      end if;
    end loop;
  end loop;

  -- Scarce = more of this exact item was requested than donated in the last 28 days.
  select coalesce(sum((n->>'qty')::int), 0) into demand
    from public.requests r, jsonb_array_elements(r.needs) n
   where r.created_at > now() - interval '28 days' and public.item_fits(it, n);
  select count(*) into supply
    from public.uniform_items i
   where i.id <> it.id and i.confirmed_at > now() - interval '28 days'
     and i.item_type = it.item_type and i.school_id is not distinct from it.school_id
     and i.gender = it.gender and i.size_rank is not distinct from it.size_rank;
  if demand > supply then
    update public.uniform_items set priority_hold_until = now() + interval '48 hours' where id = it.id;
    return 'held';
  end if;
  return 'available';
end;
$$;

-- Only the server (service role) allocates; staff call confirm_item, which checks is_staff() itself.
revoke execute on function public.item_fits(public.uniform_items, jsonb), public.need_remaining(uuid, jsonb),
  public.refresh_request_status(uuid), public.reserve_item(uuid, uuid, text), public.allocate_request(uuid)
  from public, anon, authenticated;
grant execute on function public.allocate_request(uuid) to service_role;
revoke execute on function public.confirm_item(uuid) from public, anon;
grant execute on function public.confirm_item(uuid) to authenticated;
