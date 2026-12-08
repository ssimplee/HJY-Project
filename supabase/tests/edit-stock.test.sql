-- Editing / removing confirmed stock: permissions, waitlist re-match, hold respected, reserved items protected.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email, raw_user_meta_data) values
  ('f1111111-1111-1111-1111-111111111111', 'gen2@students.edu.sg', '{}'),
  ('f3333333-3333-3333-3333-333333333333', 'staff3@hub.demo', '{}');
update public.profiles set role = 'staff' where id = 'f3333333-3333-3333-3333-333333333333';

create temp table t_ctx as
  select (select id from public.schools order by name limit 1) as school, (select id from public.hubs limit 1) as hub;
grant select on t_ctx to authenticated;

insert into public.children (id, family_id, nickname, school_id, level, gender, height_cm)
select 'cf000000-0000-0000-0000-00000000000f', 'f1111111-1111-1111-1111-111111111111', 'Kid', school, 'S1', 'boy', 150 from t_ctx;

-- Item wrongly confirmed as size M (rank 4); a P3 family is waiting for size L (rank 5).
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, size_rank, condition, photo_paths, status, confirmed_at)
select 'df000000-0000-0000-0000-000000000001', hub, school, 'shirt', 'boy', 'M', 4, 'A', '{x.jpg}', 'available', now() from t_ctx;
insert into public.requests (id, child_id, needs, priority_tier)
select 'ef000000-0000-0000-0000-000000000001', 'cf000000-0000-0000-0000-00000000000f',
       jsonb_build_array(jsonb_build_object('item_type','shirt','gender','boy','school_id',school,'size_rank',5,'qty',1,'size_up',false)),
       'P3' from t_ctx;

-- ---------- permissions ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select throws_ok($$ select public.update_stock_item('df000000-0000-0000-0000-000000000001', null, 'shirt', 'boy', 'L', 5, 'A', '{}') $$,
                 '42501', null, 'families cannot edit stock');
select throws_ok($$ select public.retire_stock_item('df000000-0000-0000-0000-000000000001', 'x') $$,
                 '42501', null, 'families cannot remove stock');
select throws_ok($$ select public.offer_to_waitlist('df000000-0000-0000-0000-000000000001', 'x') $$,
                 '42501', null, 'families cannot call the internal waitlist helper');

-- ---------- staff correct the size -> now fits the waiting family ----------
select set_config('request.jwt.claims', '{"sub":"f3333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok($$ select public.update_stock_item('df000000-0000-0000-0000-000000000001', (select school from t_ctx), 'shirt', 'boy', 'L', 5, 'C', '{}') $$,
                 '22023', null, 'grade C cannot be kept in stock');
select is(public.update_stock_item('df000000-0000-0000-0000-000000000001', (select school from t_ctx), 'shirt', 'boy', 'L', 5, 'A', '{"small mark"}'),
          'reserved', 'corrected item is matched to the waiting family');
reset role;

select is((select size_label || '/' || size_rank from public.uniform_items where id = 'df000000-0000-0000-0000-000000000001'),
          'L/5', 'correction is saved');
select is((select request_id::text from public.reservations where item_id = 'df000000-0000-0000-0000-000000000001'),
          'ef000000-0000-0000-0000-000000000001', 'reservation goes to the waiting request');

-- ---------- reserved items are protected ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f3333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok($$ select public.update_stock_item('df000000-0000-0000-0000-000000000001', null, 'shirt', 'boy', 'S', 3, 'A', '{}') $$,
                 'P0001', null, 'a reserved item cannot be edited');
reset role;

-- ---------- held item is not handed to a general family; removal ----------
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, size_rank, condition, photo_paths, status, confirmed_at, priority_hold_until)
select 'df000000-0000-0000-0000-000000000002', hub, school, 'shirt', 'boy', 'XL', 6, 'A', '{y.jpg}', 'available', now(), now() + interval '1 day' from t_ctx;
update public.requests set needs = jsonb_set(needs, '{0,size_rank}', '5'::jsonb), status = 'open'
 where id = 'ef000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f3333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is(public.update_stock_item('df000000-0000-0000-0000-000000000002', (select school from t_ctx), 'shirt', 'boy', 'L', 5, 'A', '{}'),
          'available', 'held item stays held: not given to a general (P3) family');
select lives_ok($$ select public.retire_stock_item('df000000-0000-0000-0000-000000000002', 'stained in storage') $$,
                'staff can remove an item from stock');
reset role;
select ok((select status = 'rejected' and 'Removed from stock: stained in storage' = any(defects)
             from public.uniform_items where id = 'df000000-0000-0000-0000-000000000002'),
          'removed item is kept as rejected with the reason');

select * from finish();
rollback;
