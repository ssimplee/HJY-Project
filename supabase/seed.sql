-- Demo seed v1 (runs on `npx supabase db reset`).
-- Users are NOT created here: run `npm run seed:users` (scripts/seed-users.ts) afterwards.
--
-- TODO(team, requirements Q2): replace the placeholder schools with the 5 real schools
-- whose uniforms you can borrow, and describe each uniform in colour_notes. These notes
-- are sent to Gemini as hints, so be specific (shirt colour, bottoms colour, crest position).

insert into public.schools (name, level, colour_notes) values
  ('Placeholder Secondary A', 'secondary', 'TODO: e.g. white short-sleeve shirt, navy shorts, crest on left chest pocket'),
  ('Placeholder Secondary B', 'secondary', 'TODO: e.g. white shirt with green piping, dark green shorts, crest on left chest'),
  ('Placeholder Secondary C', 'secondary', 'TODO: e.g. light blue shirt, grey pants, embroidered school name above pocket'),
  ('Placeholder Primary D',   'primary',   'TODO: e.g. white shirt, blue shorts or pinafore, crest on left chest'),
  ('Placeholder Primary E',   'primary',   'TODO: e.g. beige shirt, brown shorts, crest badge pinned on pocket');

insert into public.hubs (name, address, opening_hours, contact) values
  ('PassDown Demo Hub', 'TODO: hub address (pitch context)', 'Mon-Sat 10am-6pm', 'hub@passdown.demo');
