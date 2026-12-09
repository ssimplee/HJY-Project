-- Bring existing databases (the cloud project) up to date with the Rulang uniform notes in seed.sql.
-- seed.sql only runs on a fresh database, so already-seeded databases keep the old placeholder text.
-- On a fresh local reset this updates nothing (schools are seeded after migrations), which is fine.
update public.schools
   set colour_notes =
   'White short-sleeved button-front shirt and white square-neck blouse with small maroon "Rulang" embroidery on the wearer''s left chest. '
   'White PE polo with maroon collar, sleeve trim and side panels, and a rectangular rising-sun badge on the wearer''s left chest. '
   'Maroon PE shorts may show white "RULANG" lettering on the wearer''s left leg. '
   'Formal shorts and pleated skirt are plain maroon in the reference photos, with no visible school marking. Colour alone does not identify their school.'
 where name = 'Rulang Primary School';
