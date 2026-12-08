-- A photo of a child (or a visible name tag) must never reach stock: only a retake or a rejection.
begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

insert into auth.users (id, email, raw_user_meta_data) values ('a9999999-9999-9999-9999-999999999999', 'staff9@hub.demo', '{}');
update public.profiles set role = 'staff' where id = 'a9999999-9999-9999-9999-999999999999';

insert into public.uniform_items (id, hub_id, school_id, item_type, gender, size_label, size_rank, condition, photo_paths, status, privacy_flags)
select v.id::uuid, (select id from public.hubs limit 1), (select id from public.schools order by name limit 1),
       'shirt', 'boy', 'M', 4, 'A', array[v.photo], 'pending_review', v.flags::text[]
from (values ('b9000000-0000-0000-0000-000000000001', 'kid.jpg', '{person_in_photo}'),
             ('b9000000-0000-0000-0000-000000000002', 'tag.jpg', '{name_tag}'),
             ('b9000000-0000-0000-0000-000000000003', 'kid2.jpg', '{person_in_photo}')) v(id, photo, flags);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a9999999-9999-9999-9999-999999999999","role":"authenticated"}', true);

select throws_ok($$ select public.confirm_item('b9000000-0000-0000-0000-000000000001') $$, '23514', null,
                 'confirm_item refuses an item photographed with a person');
select throws_ok($$ update public.uniform_items set status = 'available' where id = 'b9000000-0000-0000-0000-000000000002' $$, '23514', null,
                 'a direct update cannot put a name-tag item into stock either');
select throws_ok($$ update public.uniform_items set privacy_flags = '{}' where id = 'b9000000-0000-0000-0000-000000000001' $$, '23514', null,
                 'flags cannot be cleared without new photos');
select lives_ok($$ update public.uniform_items set status = 'rejected' where id = 'b9000000-0000-0000-0000-000000000003' $$,
                'a flagged item can always be rejected');

-- Retake: new photos + AI found nothing -> flags cleared -> can be confirmed.
select lives_ok($$ update public.uniform_items set photo_paths = '{retake.jpg}', privacy_flags = '{}' where id = 'b9000000-0000-0000-0000-000000000001' $$,
                'a retake with new photos may clear the flags');
select is(public.confirm_item('b9000000-0000-0000-0000-000000000001'), 'available', 'after a clean retake the item can be confirmed');
select lives_ok($$ update public.uniform_items set photo_paths = '{retake2.jpg}', privacy_flags = '{name_tag}' where id = 'b9000000-0000-0000-0000-000000000002' $$,
                'a retake that still shows a name tag keeps the flag (allowed, item stays blocked)');

reset role;
select * from finish();
rollback;
