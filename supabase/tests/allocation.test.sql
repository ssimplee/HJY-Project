-- Allocation regression tests: instant reserve, waitlist priority order, priority hold, permissions.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

-- ---------- fixtures (as postgres) ----------
insert into auth.users (id, email, raw_user_meta_data) values
  ('a1111111-1111-1111-1111-111111111111', 'general@students.edu.sg', '{}'),
  ('b2222222-2222-2222-2222-222222222222', 'fas@students.edu.sg', '{}'),
  ('c3333333-3333-3333-3333-333333333333', 'staff2@hub.demo', '{}');
update public.profiles set role = 'staff' where id = 'c3333333-3333-3333-3333-333333333333';

insert into public.children (id, family_id, nickname, school_id, level, gender, height_cm)
select v.id::uuid, v.fam::uuid, v.nick, (select id from public.schools order by name limit 1), 'S1', 'boy', 150
from (values ('ca000000-0000-0000-0000-00000000000a', 'a1111111-1111-1111-1111-111111111111', 'Gen kid'),
             ('cb000000-0000-0000-0000-00000000000b', 'b2222222-2222-2222-2222-222222222222', 'Fas kid')) v(id, fam, nick);

create temp table t_ctx as
  select (select id from public.schools order by name limit 1) as school, (select id from public.hubs limit 1) as hub;
grant select on t_ctx to authenticated;

-- one shirt in stock (rank 4)
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, size_rank, condition, photo_paths, status, confirmed_at)
select 'd0000000-0000-0000-0000-000000000001', hub, school, 'shirt', 'boy', 'M', 4, 'A', '{a.jpg}', 'available', now() from t_ctx;

-- General family asks first for 2 shirts; FAS family asks later for 1.
insert into public.requests (id, child_id, needs, priority_tier, created_at)
select 'e0000000-0000-0000-0000-000000000001', 'ca000000-0000-0000-0000-00000000000a',
       jsonb_build_array(jsonb_build_object('item_type','shirt','gender','boy','school_id',school,'size_rank',4,'qty',2,'size_up',false)),
       'P3', now() - interval '2 hours' from t_ctx;
insert into public.requests (id, child_id, needs, priority_tier, created_at)
select 'e0000000-0000-0000-0000-000000000002', 'cb000000-0000-0000-0000-00000000000b',
       jsonb_build_array(jsonb_build_object('item_type','shirt','gender','boy','school_id',school,'size_rank',4,'qty',1,'size_up',false)),
       'P1', now() - interval '1 hour' from t_ctx;

-- ---------- instant allocation (FR-40) ----------
select is(public.allocate_request('e0000000-0000-0000-0000-000000000001'), 1, 'in-stock shirt is reserved immediately');
select is((select status::text from public.requests where id = 'e0000000-0000-0000-0000-000000000001'),
          'partially_filled', 'request with 1 of 2 shirts is partially filled (rest waitlisted)');
select ok((select collection_code ~ '^PD-[0-9A-F]{6}$' from public.requests where id = 'e0000000-0000-0000-0000-000000000001'),
          'collection code is generated');
select is((select status::text from public.uniform_items where id = 'd0000000-0000-0000-0000-000000000001'),
          'reserved', 'reserved item leaves the available pool');
select is(public.allocate_request('e0000000-0000-0000-0000-000000000002'), 0, 'nothing left for the later request');

-- ---------- waitlist priority (FR-41) ----------
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, size_rank, condition, photo_paths, status)
select 'd0000000-0000-0000-0000-000000000002', hub, school, 'shirt', 'boy', 'M', 4, 'B', '{b.jpg}', 'pending_review' from t_ctx;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select throws_ok($$ select public.confirm_item('d0000000-0000-0000-0000-000000000002') $$, '42501', null,
                 'families cannot confirm items');
select throws_ok($$ select public.allocate_request('e0000000-0000-0000-0000-000000000001') $$, '42501', null,
                 'families cannot run allocation themselves');

select set_config('request.jwt.claims', '{"sub":"c3333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is(public.confirm_item('d0000000-0000-0000-0000-000000000002'), 'reserved', 'staff confirm serves the waitlist');
reset role;

select is((select r.request_id::text from public.reservations r where r.item_id = 'd0000000-0000-0000-0000-000000000002'),
          'e0000000-0000-0000-0000-000000000002', 'P1 family who asked LATER gets it before the earlier P3 family');
select ok((select reason like 'Waitlist: P1%' from public.reservations where item_id = 'd0000000-0000-0000-0000-000000000002'),
          'reservation records why (explainable)');
select is((select count(*)::int from public.notifications where user_id = 'b2222222-2222-2222-2222-222222222222'),
          1, 'P1 family is notified');
select throws_ok($$ select public.confirm_item('d0000000-0000-0000-0000-000000000002') $$, 'P0001', null,
                 'an item cannot be confirmed twice');

-- ---------- matching rules ----------
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, size_rank, condition, photo_paths, status, confirmed_at)
select 'd0000000-0000-0000-0000-000000000003', hub, school, 'shirt', 'unisex', 'L', 5, 'A', '{c.jpg}', 'available', now() from t_ctx;
select ok(public.item_fits((select i from public.uniform_items i where id = 'd0000000-0000-0000-0000-000000000003'),
          '{"item_type":"shirt","gender":"boy","size_rank":4,"qty":1,"size_up":true}'::jsonb || jsonb_build_object('school_id', (select school from t_ctx))),
          'unisex item one size up fits a boy who asked to size up');
select ok(not public.item_fits((select i from public.uniform_items i where id = 'd0000000-0000-0000-0000-000000000003'),
          '{"item_type":"shirt","gender":"boy","size_rank":4,"qty":1,"size_up":false}'::jsonb || jsonb_build_object('school_id', (select school from t_ctx))),
          'but not without size-up');

-- ---------- priority hold for scarce sizes (FR-44) ----------
-- Recent demand for rank-6 shirts (2 asked, request since cancelled) and no supply -> scarce.
insert into public.requests (child_id, needs, priority_tier, status)
select 'ca000000-0000-0000-0000-00000000000a',
       jsonb_build_array(jsonb_build_object('item_type','shirt','gender','boy','school_id',school,'size_rank',6,'qty',2,'size_up',false)),
       'P3', 'cancelled' from t_ctx;
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, size_rank, condition, photo_paths, status)
select 'd0000000-0000-0000-0000-000000000004', hub, school, 'shirt', 'boy', 'XL', 6, 'A', '{d.jpg}', 'pending_review' from t_ctx;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c3333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is(public.confirm_item('d0000000-0000-0000-0000-000000000004'), 'held', 'scarce size is held for priority families');
reset role;

insert into public.requests (id, child_id, needs, priority_tier)
select 'e0000000-0000-0000-0000-000000000003', 'ca000000-0000-0000-0000-00000000000a',
       jsonb_build_array(jsonb_build_object('item_type','shirt','gender','boy','school_id',school,'size_rank',6,'qty',1,'size_up',false)),
       'P3' from t_ctx;
select is(public.allocate_request('e0000000-0000-0000-0000-000000000003'), 0, 'general family cannot take a held item');

reset role;
select * from finish();
rollback;
