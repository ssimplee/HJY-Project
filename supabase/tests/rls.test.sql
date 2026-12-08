-- RLS + trigger regression tests. Run with `npm run test:db` (needs local Supabase running).
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

-- ---------- fixtures (as postgres) ----------
insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', 'amy@students.edu.sg', '{}'),
  ('22222222-2222-2222-2222-222222222222', 'ben@students.edu.sg', '{"role":"staff"}'),
  ('33333333-3333-3333-3333-333333333333', 'staff@hub.demo', '{}'),
  ('44444444-4444-4444-4444-444444444444', 'someone@gmail.com', '{}');
update public.profiles set role = 'staff' where id = '33333333-3333-3333-3333-333333333333';

insert into public.children (id, family_id, nickname, school_id, level, gender, height_cm)
select 'c2222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', 'Ben jr',
       id, 'S1', 'boy', 158 from public.schools limit 1;

insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, photo_paths, status)
select 'a0000000-0000-0000-0000-000000000001', h.id, s.id, 'shirt', 'boy', 'M', '{x.jpg}', 'available'
from public.hubs h, public.schools s limit 1;
insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, photo_paths, status)
select 'a0000000-0000-0000-0000-000000000002', h.id, s.id, 'shorts', 'boy', '30', '{y.jpg}', 'pending_review'
from public.hubs h, public.schools s limit 1;

insert into public.notifications (id, user_id, message)
values ('b0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'hello');

-- ---------- signup trigger ----------
select is((select role::text from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
          'family', 'new user gets a family profile');
select is((select student_email from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
          'amy@students.edu.sg', 'student email is stored');
select is((select student_email from public.profiles where id = '44444444-4444-4444-4444-444444444444'),
          null, 'non-student email is not stored as student_email');
select is((select role::text from public.profiles where id = '22222222-2222-2222-2222-222222222222'),
          'family', 'role in signup metadata is ignored (no self-promotion to staff)');

-- ---------- as family Amy ----------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);

select is((select count(*)::int from public.profiles), 1, 'family sees only own profile');
select is(public.is_staff(), false, 'family is not staff');

update public.profiles set priority_tier = 'P1', role = 'staff' where id = auth.uid();
select is((select priority_tier::text from public.profiles where id = auth.uid()), null,
          'family cannot set own priority tier or role');

select is((select count(*)::int from public.children), 0, 'family cannot see other families'' children');
select lives_ok($$ insert into public.children (family_id, nickname, school_id, level, gender)
                   select auth.uid(), 'Amy jr', id, 'P1', 'girl' from public.schools limit 1 $$,
                'family can add own child');
select throws_ok($$ insert into public.children (family_id, nickname, school_id, level, gender)
                    select '22222222-2222-2222-2222-222222222222', 'x', id, 'P1', 'girl' from public.schools limit 1 $$,
                 '42501', null, 'family cannot add a child to another family');

select is((select count(*)::int from public.uniform_items), 0, 'family cannot read uniform_items directly');
select is((select count(*)::int from public.catalogue where id in
          ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002')), 1,
          'catalogue shows only available fixture items');
select is((select count(*)::int from public.family_directory), 0, 'family directory is empty for families');

select throws_ok($$ insert into public.requests (child_id, needs, priority_tier)
                    select id, '[]', 'P1' from public.children limit 1 $$,
                 '42501', null, 'family cannot create requests directly (server only)');

select lives_ok($$ update public.notifications set read = true where id = 'b0000000-0000-0000-0000-000000000001' $$,
                'family can mark own notification read');
select throws_ok($$ update public.notifications set message = 'hacked' $$,
                 '42501', null, 'family cannot edit notification text');

select throws_ok($$ insert into storage.objects (bucket_id, name) values ('uniform-photos', 'x.jpg') $$,
                 '42501', null, 'family cannot upload uniform photos');
update public.uniform_items set status = 'available' where id = 'a0000000-0000-0000-0000-000000000002';

-- ---------- as staff ----------
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is((select count(*)::int from public.uniform_items where id in
          ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002')), 2,
          'staff sees all fixture items');
select ok((select count(*) from public.family_directory) >= 3, 'staff sees family directory');
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('uniform-photos', 'scan1.jpg') $$,
                'staff can upload uniform photos');
select is((select status::text from public.uniform_items where id = 'a0000000-0000-0000-0000-000000000002'),
          'pending_review', 'family update of an item had no effect');
update public.uniform_items set status = 'available', confirmed_at = now(), size_label = 'L'
  where id = 'a0000000-0000-0000-0000-000000000002' and status = 'pending_review';
select is((select status::text from public.uniform_items where id = 'a0000000-0000-0000-0000-000000000002'),
          'available', 'staff can confirm a scanned item');
select lives_ok($$ insert into public.uniform_items (hub_id, photo_paths, status)
                   select id, '{scan1.jpg}', 'pending_review' from public.hubs limit 1 $$,
                'staff can create a pending item from a scan');

reset role;
select * from finish();
rollback;
