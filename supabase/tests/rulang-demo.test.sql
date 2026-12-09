begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a9c00000-0000-4000-8000-000000000001', 'rulang-waiting@students.edu.sg', '{}'),
  ('a9c00000-0000-4000-8000-000000000002', 'rulang-pickup@students.edu.sg', '{}');

set local role service_role;
select public.seed_rulang_demo('a9c00000-0000-4000-8000-000000000001', 'a9c00000-0000-4000-8000-000000000002');
reset role;

select is((select count(*)::int from public.uniform_items i join public.schools s on i.school_id = s.id
  where i.demo_only and s.name = 'Rulang Primary School'), 3, 'all three seeded items are at Rulang');
select is((select count(*)::int from public.uniform_items where demo_only and priority_hold_until > now()), 1,
  'one demo hold is still active');
select is((select pickup_by from public.reservations where item_id = 'a9c30000-0000-4000-8000-000000000002'),
  current_date - 1, 'the demo pickup was due yesterday');

select ok((select not public.item_fits(i, (r.needs->0) - 'demo_only')
  from public.uniform_items i cross join public.requests r
  where i.id = 'a9c30000-0000-4000-8000-000000000001' and r.collection_code = 'PD-RULANG-WAIT'),
  'normal requests cannot match demo stock');
select ok((select not public.item_fits(jsonb_populate_record(i, '{"demo_only":false}'), r.needs->0)
  from public.uniform_items i cross join public.requests r
  where i.id = 'a9c30000-0000-4000-8000-000000000001' and r.collection_code = 'PD-RULANG-WAIT'),
  'demo requests cannot match normal stock');

select is(public.release_holds(), 1, 'release processes only the ended hold');
select is(public.expire_reservations(), 1, 'expiry processes the overdue pickup');
select is((select count(*)::int from public.reservations rv join public.requests r on r.id = rv.request_id
  where r.collection_code = 'PD-RULANG-WAIT' and rv.status = 'reserved'), 2, 'both uniforms go to the demo waitlist');

select public.seed_rulang_demo('a9c00000-0000-4000-8000-000000000001', 'a9c00000-0000-4000-8000-000000000002');
select is((select count(*)::int from public.uniform_items where demo_only), 3, 'seeding again reuses the same items');
select is((select count(*)::int from public.reservations rv join public.uniform_items i on i.id = rv.item_id
  where i.demo_only), 1, 'seeding again restores the original pickup and clears the previous demo allocations');
select is((select status::text from public.requests where collection_code = 'PD-RULANG-WAIT'), 'open',
  'the waitlist is ready to replay');

select * from finish();
rollback;
