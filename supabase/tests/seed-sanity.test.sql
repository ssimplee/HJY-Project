-- Demo data must look right to a judge clicking around.
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);
select is((select count(*)::int from public.uniform_items i join public.schools s on s.id = i.school_id
            where s.name = 'Hwa Chong Institution' and i.gender <> 'boy'), 0, 'Hwa Chong (boys'' school) has only boys'' items');
select is((select count(*)::int from public.uniform_items where item_type in ('shirt', 'shorts') and gender = 'girl'), 0, 'no girls'' shirts/shorts');
select is((select count(*)::int from public.uniform_items where item_type in ('blouse', 'skirt', 'pinafore') and gender <> 'girl'), 0, 'blouses/skirts/pinafores are girls''');
select is((select count(*)::int from public.uniform_items i join public.schools s on s.id = i.school_id
            where s.level = 'primary' and i.item_type = 'skirt'), 0, 'primary schools get pinafores, not skirts');
select ok((select count(*) from public.uniform_items where status = 'available') >= 28, 'demo history is still there for wait estimates');
select * from finish();
rollback;
