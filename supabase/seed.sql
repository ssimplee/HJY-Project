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
