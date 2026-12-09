alter table public.uniform_items add column demo_only boolean not null default false;

-- Keep seeded stock and seeded requests out of normal allocation in both directions.
create or replace function public.item_fits(i public.uniform_items, need jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select i.demo_only = coalesce(need->'demo_only' = 'true'::jsonb, false)
     and i.item_type = (need->>'item_type')::public.item_type
     and i.school_id is not distinct from nullif(need->>'school_id', '')::uuid
     and (i.gender = 'unisex' or i.gender = (need->>'gender')::public.gender_fit)
     and (
       i.size_rank = 0 or (need->>'size_rank')::int = 0
       or i.size_rank = (need->>'size_rank')::int
       or (coalesce((need->>'size_up')::boolean, false) and i.size_rank = (need->>'size_rank')::int + 1)
     );
$$;

create function public.seed_rulang_demo(p_waiting_family uuid, p_pickup_family uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  rulang_id uuid;
  hub_id uuid;
  waiting_child constant uuid := 'a9c10000-0000-4000-8000-000000000001';
  pickup_child constant uuid := 'a9c10000-0000-4000-8000-000000000002';
  waiting_request constant uuid := 'a9c20000-0000-4000-8000-000000000001';
  pickup_request constant uuid := 'a9c20000-0000-4000-8000-000000000002';
  expired_hold_item constant uuid := 'a9c30000-0000-4000-8000-000000000001';
  overdue_pickup_item constant uuid := 'a9c30000-0000-4000-8000-000000000002';
  active_hold_item constant uuid := 'a9c30000-0000-4000-8000-000000000003';
  pe_need jsonb;
  shirt_need jsonb;
begin
  perform pg_advisory_xact_lock(310921, 1);
  select id into rulang_id from public.schools where name = 'Rulang Primary School' and level = 'primary';
  select id into hub_id from public.hubs where name = 'PassDown Demo Hub' order by id limit 1;
  if rulang_id is null or hub_id is null then
    raise exception 'Load the base seed for Rulang Primary School and PassDown Demo Hub first';
  end if;

  update public.profiles set display_name = 'Rulang Demo Waiting Family', priority_tier = 'P3', income_band = 'mid', is_fas = false
   where id = p_waiting_family and role = 'family' and student_email = 'rulang-waiting@students.edu.sg';
  if not found then raise exception 'Rulang demo waiting family is missing'; end if;

  update public.profiles set display_name = 'Rulang Demo Pickup Family', priority_tier = 'P1', income_band = 'low', is_fas = true
   where id = p_pickup_family and role = 'family' and student_email = 'rulang-pickup@students.edu.sg';
  if not found then raise exception 'Rulang demo pickup family is missing'; end if;

  insert into public.children (id, family_id, nickname, school_id, level, gender, height_cm)
  values (waiting_child, p_waiting_family, 'Rulang Demo Waitlist', rulang_id, 'P4', 'boy', 145),
         (pickup_child, p_pickup_family, 'Rulang Demo Pickup', rulang_id, 'P4', 'boy', 145)
  on conflict (id) do update set family_id = excluded.family_id, nickname = excluded.nickname,
    school_id = excluded.school_id, level = excluded.level, gender = excluded.gender, height_cm = excluded.height_cm;

  pe_need := jsonb_build_object('item_type', 'pe_top', 'gender', 'boy', 'school_id', rulang_id,
    'size_rank', 4, 'qty', 1, 'size_up', false, 'demo_only', true);
  shirt_need := pe_need || '{"item_type":"shirt"}'::jsonb;

  delete from public.notifications
   where user_id in (p_waiting_family, p_pickup_family)
     and link in ('/requests/' || waiting_request, '/requests/' || pickup_request);
  delete from public.reservations
   where item_id in (expired_hold_item, overdue_pickup_item, active_hold_item);

  insert into public.requests (id, child_id, needs, priority_tier, fulfilment, collection_code, status, created_at)
  values (waiting_request, waiting_child, jsonb_build_array(pe_need, shirt_need), 'P3', 'collect', 'PD-RULANG-WAIT', 'open', now() - interval '3 days'),
         (pickup_request, pickup_child, jsonb_build_array(shirt_need), 'P1', 'collect', 'PD-RULANG-PICKUP', 'filled', now() - interval '8 days')
  on conflict (id) do update set child_id = excluded.child_id, needs = excluded.needs,
    priority_tier = excluded.priority_tier, fulfilment = excluded.fulfilment, collection_code = excluded.collection_code,
    status = excluded.status, created_at = excluded.created_at, delivery_address = null;

  insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, size_rank,
    condition, photo_paths, status, confirmed_at, priority_hold_until, demo_only)
  values (expired_hold_item, hub_id, rulang_id, 'pe_top', 'boy', 'M', 4, 'A', '{}', 'available',
          now() - interval '48 hours 1 minute', now() - interval '1 minute', true),
         (overdue_pickup_item, hub_id, rulang_id, 'shirt', 'boy', 'M', 4, 'A', '{}', 'reserved',
          now() - interval '8 days', null, true),
         (active_hold_item, hub_id, rulang_id, 'pe_top', 'boy', 'S', 3, 'A', '{}', 'available',
          now(), now() + interval '48 hours', true)
  on conflict (id) do update set hub_id = excluded.hub_id, school_id = excluded.school_id,
    item_type = excluded.item_type, gender = excluded.gender, size_label = excluded.size_label,
    size_rank = excluded.size_rank, condition = excluded.condition, photo_paths = excluded.photo_paths,
    status = excluded.status, confirmed_at = excluded.confirmed_at, priority_hold_until = excluded.priority_hold_until,
    demo_only = excluded.demo_only;

  insert into public.reservations (request_id, item_id, hub_id, status, pickup_by, reason)
  values (pickup_request, overdue_pickup_item, hub_id, 'ready', current_date - 1, 'Rulang demo: pickup deadline passed');
end;
$$;

revoke execute on function public.seed_rulang_demo(uuid, uuid) from public, anon, authenticated;
grant execute on function public.seed_rulang_demo(uuid, uuid) to service_role;
