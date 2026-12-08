-- Day 3 regression tests: packing, notifications, hold release and estimates.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email, raw_user_meta_data) values
  ('d3111111-1111-1111-1111-111111111111', 'day3family@students.edu.sg', '{}'),
  ('d3222222-2222-2222-2222-222222222222', 'day3other@students.edu.sg', '{}'),
  ('d3333333-3333-3333-3333-333333333333', 'day3staff@hub.demo', '{}');
update public.profiles set role = 'staff' where id = 'd3333333-3333-3333-3333-333333333333';
update public.profiles set priority_tier = 'P3' where id in
  ('d3111111-1111-1111-1111-111111111111', 'd3222222-2222-2222-2222-222222222222');

create temp table d3_ctx as
select (select id from public.schools order by name limit 1) school,
       (select id from public.hubs limit 1) hub;
grant select on d3_ctx to authenticated;

insert into public.children (id, family_id, nickname, school_id, level, gender, height_cm)
select 'd3c11111-1111-1111-1111-111111111111', 'd3111111-1111-1111-1111-111111111111', 'Day kid', school, 'S1', 'boy', 150 from d3_ctx;
insert into public.children (id, family_id, nickname, school_id, level, gender, height_cm)
select 'd3c22222-2222-2222-2222-222222222222', 'd3222222-2222-2222-2222-222222222222', 'Other kid', school, 'S1', 'boy', 150 from d3_ctx;

insert into public.requests (id, child_id, needs, priority_tier, fulfilment, collection_code)
select 'd3e11111-1111-1111-1111-111111111111', 'd3c11111-1111-1111-1111-111111111111',
       jsonb_build_array(jsonb_build_object('item_type','shirt','gender','boy','school_id',school,'size_rank',4,'qty',2,'size_up',false)),
       'P3', 'collect', 'PD-DAY311' from d3_ctx;
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, size_rank, condition, photo_paths, status, confirmed_at)
select 'd3a11111-1111-1111-1111-111111111111', hub, school, 'shirt', 'boy', 'M', 4, 'A', '{day3.jpg}', 'reserved', now() from d3_ctx;
insert into public.reservations (request_id, item_id, hub_id, reason)
select 'd3e11111-1111-1111-1111-111111111111', 'd3a11111-1111-1111-1111-111111111111', hub, 'In stock at request time' from d3_ctx;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d3111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select throws_ok($$ select public.mark_request_ready('d3e11111-1111-1111-1111-111111111111') $$,
  '42501', null, 'family cannot mark a request ready');

select set_config('request.jwt.claims', '{"sub":"d3333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is(public.mark_request_ready('d3e11111-1111-1111-1111-111111111111'), 1, 'staff packs the reserved item');
reset role;
select is((select status::text from public.reservations where item_id = 'd3a11111-1111-1111-1111-111111111111'), 'ready', 'reservation becomes ready');
select is((select pickup_by from public.reservations where item_id = 'd3a11111-1111-1111-1111-111111111111'), current_date + 7, 'collection deadline is seven days');
select is((select count(*)::int from public.notifications where user_id = 'd3111111-1111-1111-1111-111111111111'), 1, 'ready notification is created');

update public.reservations set pickup_by = current_date + 2 where item_id = 'd3a11111-1111-1111-1111-111111111111';
select is(public.notify_expiring_reservations(), 1, 'two-day expiry reminder is created');
select is(public.notify_expiring_reservations(), 0, 'expiry reminder is not duplicated');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"d3111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select ok((select count(*) from public.wait_estimate('d3e11111-1111-1111-1111-111111111111')) > 0, 'family can calculate its wait estimate');
select set_config('request.jwt.claims', '{"sub":"d3222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select throws_ok($$ select * from public.wait_estimate('d3e11111-1111-1111-1111-111111111111') $$,
  '42501', null, 'another family cannot read the estimate');
reset role;

insert into public.requests (id, child_id, needs, priority_tier)
select 'd3e22222-2222-2222-2222-222222222222', 'd3c22222-2222-2222-2222-222222222222',
       jsonb_build_array(jsonb_build_object('item_type','pe_top','gender','boy','school_id',school,'size_rank',5,'qty',1,'size_up',false)), 'P3' from d3_ctx;
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, size_rank, condition, photo_paths, status, confirmed_at, priority_hold_until)
select 'd3a22222-2222-2222-2222-222222222222', hub, school, 'pe_top', 'boy', 'L', 5, 'A', '{hold.jpg}', 'available', now(), now() - interval '1 minute' from d3_ctx;
select is(public.release_holds(), 1, 'expired priority hold is released');
select is((select request_id::text from public.reservations where item_id = 'd3a22222-2222-2222-2222-222222222222'),
  'd3e22222-2222-2222-2222-222222222222', 'released item serves the P3 waitlist');
select is((select count(*)::int from public.notifications where user_id = 'd3222222-2222-2222-2222-222222222222'), 1, 'waitlisted family is notified after release');

select * from finish();
rollback;
