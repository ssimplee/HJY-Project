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
  ('Rulang Primary School', 'primary',
   'School colours red, blue and yellow (crest uses these colours). '
   'TODO: describe shirt, bottoms and where the crest/badge sits from a real uniform.'),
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
with demo as (
  select n,
         (array_agg(s.id order by s.name))[1 + (n % count(*)::int)] as school_id
    from generate_series(0, 27) n
    cross join public.schools s
   group by n
), first_hub as (
  select id from public.hubs order by id limit 1
)
insert into public.uniform_items (
  hub_id, school_id, item_type, gender, size_label, size_rank, condition,
  photo_paths, status, confirmed_at
)
select h.id,
       case when d.n % 7 in (5, 6) then null else d.school_id end,
       (case d.n % 7
          when 0 then 'shirt' when 1 then 'blouse' when 2 then 'shorts'
          when 3 then 'skirt' when 4 then 'pe_top' when 5 then 'shoes'
          else 'socks'
        end)::public.item_type,
       (case when d.n % 7 in (5, 6) then 'unisex'
             when d.n % 2 = 0 then 'boy' else 'girl' end)::public.gender_fit,
       case when d.n % 7 = 5 then (4 + d.n % 5)::text
            when d.n % 7 = 6 then 'One size'
            else (array['S','M','L','XL'])[1 + (d.n % 4)] end,
       case when d.n % 7 = 5 then 4 + d.n % 5
            when d.n % 7 = 6 then 0
            else 3 + d.n % 4 end,
       case when d.n % 4 = 0 then 'B' else 'A' end::public.condition_grade,
       array['demo/history-' || d.n || '.jpg'],
       'available'::public.item_status,
       now() - make_interval(days => d.n)
  from demo d cross join first_hub h;
