begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email, raw_user_meta_data) values
  ('f4111111-1111-1111-1111-111111111111', 'day4a@students.edu.sg', '{}'),
  ('f4222222-2222-2222-2222-222222222222', 'day4b@students.edu.sg', '{}'),
  ('f4333333-3333-3333-3333-333333333333', 'day4staff@hub.demo', '{}');
update public.profiles set role = 'staff' where id = 'f4333333-3333-3333-3333-333333333333';

create temp table d4_ctx as select (select id from public.schools order by name limit 1) school, (select id from public.hubs limit 1) hub;
grant select on d4_ctx to authenticated;
insert into public.children (id, family_id, nickname, school_id, level, gender)
select 'f4c11111-1111-1111-1111-111111111111', 'f4111111-1111-1111-1111-111111111111', 'Collect kid', school, 'S1', 'boy' from d4_ctx;
insert into public.children (id, family_id, nickname, school_id, level, gender)
select 'f4c22222-2222-2222-2222-222222222222', 'f4222222-2222-2222-2222-222222222222', 'Delivery kid', school, 'S1', 'boy' from d4_ctx;

insert into public.requests (id, child_id, needs, priority_tier, fulfilment, collection_code, status)
select 'f4e11111-1111-1111-1111-111111111111', 'f4c11111-1111-1111-1111-111111111111', jsonb_build_array(jsonb_build_object('item_type','shirt','gender','boy','school_id',school,'size_rank',4,'qty',1,'size_up',false)), 'P3', 'collect', 'PD-DAY4A', 'filled' from d4_ctx;
insert into public.requests (id, child_id, needs, priority_tier, fulfilment, delivery_address, status)
select 'f4e22222-2222-2222-2222-222222222222', 'f4c22222-2222-2222-2222-222222222222', jsonb_build_array(jsonb_build_object('item_type','pe_top','gender','boy','school_id',school,'size_rank',5,'qty',1,'size_up',false)), 'P1', 'deliver', '1 Demo Street', 'filled' from d4_ctx;
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_rank, size_label, condition, photo_paths, status, confirmed_at)
select 'f4a11111-1111-1111-1111-111111111111', hub, school, 'shirt', 'boy', 4, 'M', 'A', '{c.jpg}', 'reserved', now() from d4_ctx;
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_rank, size_label, condition, photo_paths, status, confirmed_at)
select 'f4a22222-2222-2222-2222-222222222222', hub, school, 'pe_top', 'boy', 5, 'L', 'A', '{d.jpg}', 'reserved', now() from d4_ctx;
insert into public.reservations (request_id, item_id, hub_id, status, pickup_by, reason)
select 'f4e11111-1111-1111-1111-111111111111', 'f4a11111-1111-1111-1111-111111111111', hub, 'ready', current_date + 7, 'test' from d4_ctx;
insert into public.reservations (request_id, item_id, hub_id, status, reason)
select 'f4e22222-2222-2222-2222-222222222222', 'f4a22222-2222-2222-2222-222222222222', hub, 'ready', 'test' from d4_ctx;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f4111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.request_item_progress('f4e11111-1111-1111-1111-111111111111')), 1,
  'family can read limited item progress for its request');
select is((select item_type::text from public.request_item_progress('f4e11111-1111-1111-1111-111111111111')), 'shirt',
  'item progress identifies which request line is ready');
select set_config('request.jwt.claims', '{"sub":"f4222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select throws_ok($$ select * from public.request_item_progress('f4e11111-1111-1111-1111-111111111111') $$,
  '42501', null, 'another family cannot read item progress');
select set_config('request.jwt.claims', '{"sub":"f4111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select throws_ok($$ select public.collect_request('f4e11111-1111-1111-1111-111111111111') $$, '42501', null, 'family cannot complete handover');
select set_config('request.jwt.claims', '{"sub":"f4333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is(public.collect_request('f4e11111-1111-1111-1111-111111111111'), 1, 'staff collects a ready request');
reset role;
select is((select status::text from public.reservations where item_id = 'f4a11111-1111-1111-1111-111111111111'), 'collected', 'reservation records collection');
select is((select status::text from public.uniform_items where id = 'f4a11111-1111-1111-1111-111111111111'), 'collected', 'inventory records collection');
select is((select status::text from public.requests where id = 'f4e11111-1111-1111-1111-111111111111'), 'completed', 'fully handed-over request completes');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f4333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is(public.dispatch_request('f4e22222-2222-2222-2222-222222222222'), 1, 'staff dispatches delivery');
select is(public.deliver_request('f4e22222-2222-2222-2222-222222222222'), 1, 'staff completes delivery');
reset role;
select is((select delivery_address from public.requests where id = 'f4e22222-2222-2222-2222-222222222222'), null, 'address is deleted after delivery');
select is((select status::text from public.uniform_items where id = 'f4a22222-2222-2222-2222-222222222222'), 'delivered', 'inventory records delivery');
select is((select count(*)::int from public.notifications where user_id = 'f4222222-2222-2222-2222-222222222222'), 2, 'dispatch and delivery notify the family');

-- A demand line with no matching stock appears in gaps for staff only.
insert into public.requests (id, child_id, needs, priority_tier)
select 'f4e33333-3333-3333-3333-333333333333', 'f4c11111-1111-1111-1111-111111111111', jsonb_build_array(jsonb_build_object('item_type','pants','gender','boy','school_id',school,'size_rank',8,'qty',2,'size_up',false)), 'P3' from d4_ctx;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f4333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select ok((select count(*) from public.stock_gaps where item_type = 'pants' and size_rank = 8) = 1, 'staff sees unmet stock gaps');
select ok((select items_given_out >= 2 from public.impact_metrics), 'impact totals include handovers');
select set_config('request.jwt.claims', '{"sub":"f4111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select is((select count(*)::int from public.stock_gaps), 0, 'family cannot see staff gaps');
reset role;

-- Expired collection is reassigned to the priority-ordered waitlist.
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_rank, size_label, condition, photo_paths, status, confirmed_at)
select 'f4a33333-3333-3333-3333-333333333333', hub, school, 'pants', 'boy', 8, 'XXXL', 'A', '{e.jpg}', 'reserved', now() from d4_ctx;
insert into public.reservations (request_id, item_id, hub_id, status, pickup_by, reason)
select 'f4e11111-1111-1111-1111-111111111111', 'f4a33333-3333-3333-3333-333333333333', hub, 'ready', current_date - 1, 'expired fixture' from d4_ctx;
select is(public.expire_reservations(), 1, 'past-due ready reservation expires');
select is((select request_id::text from public.reservations where item_id = 'f4a33333-3333-3333-3333-333333333333' and status = 'reserved'), 'f4e33333-3333-3333-3333-333333333333', 'expired item moves to matching waitlist');
select ok((select count(*) from public.notifications where user_id = 'f4111111-1111-1111-1111-111111111111') >= 1, 'expired family is notified');
select is((select count(*)::int from public.reservations where item_id = 'f4a33333-3333-3333-3333-333333333333'), 2, 'expiry keeps an audit trail and creates a new reservation');

select * from finish();
rollback;
