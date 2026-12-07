import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseSeedSchools } from "../../lib/seed-schools.ts";

test("reads every school from the real seed.sql (keeps scan:test working without a DB)", () => {
  const schools = parseSeedSchools(readFileSync(join(import.meta.dirname, "../../supabase/seed.sql"), "utf8"));
  assert.deepEqual(schools.map((s) => s.name), [
    "Nanyang Primary School", "Rulang Primary School", "Hwa Chong Institution", "Dunman High School", "Nan Hua High School",
  ]);
  assert.ok(schools.every((s) => s.colour_notes && s.colour_notes.length > 20));
  assert.match(schools[0].colour_notes!, /南洋/);
});

test("handles escaped quotes and literals split across lines", () => {
  const [s] = parseSeedSchools(`insert into public.schools (name, level, colour_notes) values
  ('St Jo''s', 'primary',
   'white shirt, '
   'boys'' blue shorts');`);
  assert.deepEqual(s, { id: "seed-1", name: "St Jo's", level: "primary", colour_notes: "white shirt, boys' blue shorts" });
});
