-- Demo seed (runs on `npx supabase db reset`).
-- Users are NOT created here: `npm run db:reset` runs scripts/seed-users.ts afterwards.
--
-- colour_notes are sent to Gemini as hints, so they describe what is VISIBLE on a garment.
-- Most of these schools use similar white shirts with metal buttons, so the school is mainly
-- told apart by embroidered text / badge. Lines marked TODO are unverified: check them against
-- the uniforms you borrow and fix them (plain bottoms usually can't be told apart at all).

insert into public.schools (name, level, colour_notes) values
  ('Nanyang Primary School', 'primary',
   'White short-sleeved shirt with shoulder epaulettes (buttoned), two flap chest pockets, metal buttons, '
   'school name "南洋" embroidered in red Chinese characters on the left chest. '
   'TODO: confirm bottoms colour and girls'' attire.'),
  -- Rulang crest: https://www.rulangpri.moe.edu.sg/about-rulang/school-crest-n-philosophy/
  -- Uniform pieces: https://shanghai-uniforms.sg/shop/category/rulang-primary-151
  -- Garment colours and marking placement observed in the six Rulang reference photos.
  ('Rulang Primary School', 'primary',
   'White short-sleeved button-front shirt and white square-neck blouse with small maroon "Rulang" embroidery on the wearer''s left chest. '
   'White PE polo with maroon collar, sleeve trim and side panels, and a rectangular rising-sun badge on the wearer''s left chest. '
   'Maroon PE shorts may show white "RULANG" lettering on the wearer''s left leg. '
   'Formal shorts and pleated skirt are plain maroon in the reference photos, with no visible school marking. Colour alone does not identify their school.'),
  ('Hwa Chong Institution', 'secondary',
   'White short-sleeved shirt with four brass buttons (two on the shoulder epaulettes), worn with khaki shorts (Sec 1-3). '
   'PE T-shirt / shorts may carry the school logo, school name or the "华中" calligraphic logo.'),
  ('Dunman High School', 'secondary',
   'White shirt / blouse fitted with school metal buttons; school colours red, blue and white; badge pinned on. '
   'TODO: confirm bottoms colour and badge position.'),
  ('Nan Hua High School', 'secondary',
   'White shirt with two shoulder flaps on each side and metal buttons at the shoulders, school name in Traditional '
   'Chinese ("南華") on the shirt; boys'' shirt has two chest pockets each fastened with a metal button ("studded shirt"). '
   'TODO: confirm bottoms colour.');

insert into public.hubs (name, address, opening_hours, contact) values
  ('PassDown Demo Hub', 'TODO: hub address (pitch context)', 'Mon-Sat 10am-6pm', 'hub@passdown.demo');

-- Twenty-eight days of anonymous donation history. Besides making the wait-time
-- estimate meaningful, these rows give the request form a small demo inventory.
-- Items match each school: shirts/shorts are boys', blouses/skirts girls', primary girls wear
-- pinafores, and Hwa Chong Institution (boys' school) only gets boys' items.
with demo as (
  select n,
         (array_agg(s.id order by s.name))[1 + (n % count(*)::int)] as school_id
    from generate_series(0, 27) n
    cross join public.schools s
   group by n
), first_hub as (
  select id from public.hubs order by id limit 1
), typed as (
  select d.n, d.school_id, s.level, s.name = 'Hwa Chong Institution' as boys_only,
         (array['shirt','blouse','shorts','skirt','pe_top','shoes','socks'])[1 + d.n % 7] as base_type
    from demo d join public.schools s on s.id = d.school_id
), fitted as (
  select n, school_id,
         case when base_type = 'blouse' and boys_only then 'shirt'
              when base_type = 'skirt' and boys_only then 'shorts'
              when base_type = 'skirt' and level = 'primary' then 'pinafore'
              else base_type end as item_type,
         case when base_type in ('shoes', 'socks') then 'unisex'
              when base_type in ('shirt', 'shorts') or boys_only then 'boy'
              when base_type in ('blouse', 'skirt') then 'girl'
              when n % 2 = 0 then 'boy' else 'girl' end as gender
    from typed
)
insert into public.uniform_items (
  hub_id, school_id, item_type, gender, size_label, size_rank, condition,
  photo_paths, status, confirmed_at
)
select h.id,
       case when f.item_type in ('shoes', 'socks') then null else f.school_id end,
       f.item_type::public.item_type,
       f.gender::public.gender_fit,
       case when f.n % 7 = 5 then (4 + f.n % 5)::text
            when f.n % 7 = 6 then 'One size'
            else (array['S','M','L','XL'])[1 + (f.n % 4)] end,
       case when f.n % 7 = 5 then 4 + f.n % 5
            when f.n % 7 = 6 then 0
            else 3 + f.n % 4 end,
       case when f.n % 4 = 0 then 'B' else 'A' end::public.condition_grade,
       array['demo/history-' || f.n || '.jpg'],
       'available'::public.item_status,
       now() - make_interval(days => f.n)
  from fitted f cross join first_hub h;
