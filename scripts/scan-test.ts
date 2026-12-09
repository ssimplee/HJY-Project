// Day 1 check for Person A: does Gemini read our real uniforms well enough?
//
// 1. Put photos in scripts/photos/<item-name>/ — 1.jpg = whole garment, 2.jpg = label (optional).
//    (scripts/photos is git-ignored: labels can carry children's names.)
// 2. Fill GEMINI_API_KEY in .env.local. With local Supabase running, the real school list is used.
// 3. npm run scan:test (add -- --seed to use the current seed.sql without resetting Supabase)
import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { School } from "../lib/domain.ts";
import { scanUniform } from "../lib/ai/scan.ts";
import { parseSeedSchools } from "../lib/seed-schools.ts";

const PHOTOS = join(import.meta.dirname, "photos");
const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const useSeed = process.argv.includes("--seed");

// Keep all configured schools in the prompt, including when the photos are from just one school.
async function loadSchools(): Promise<School[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!useSeed && url && key) {
    const { data, error } = await createClient(url, key).from("schools").select("id, name, level, colour_notes");
    if (!error && data?.length) return data as School[];
  }
  const seed = parseSeedSchools(await readFile(join(import.meta.dirname, "../supabase/seed.sql"), "utf8"));
  console.warn(`Using all ${seed.length} schools from supabase/seed.sql.`);
  return seed;
}

const items = (await readdir(PHOTOS, { withFileTypes: true })).filter((d) => d.isDirectory());
if (items.length === 0) {
  console.error(`No item folders in ${PHOTOS}. Create e.g. scripts/photos/shirt-1/1.jpg`);
  process.exit(1);
}
const schools = await loadSchools();

let ok = 0;
for (const item of items) {
  const dir = join(PHOTOS, item.name);
  const files = (await readdir(dir)).filter((f) => MIME[extname(f).toLowerCase()]).sort().slice(0, 2);
  const images = await Promise.all(files.map(async (f) => ({
    mimeType: MIME[extname(f).toLowerCase()],
    base64: (await readFile(join(dir, f))).toString("base64"),
  })));

  const started = Date.now();
  try {
    const { result, overall, lowFields } = await scanUniform({ images, schools });
    const school = schools.find((s) => s.id === result.school_id)?.name ?? (result.is_general_item ? "general item" : "unknown");
    console.log(`\n✔ ${item.name} (${Date.now() - started} ms, overall confidence ${overall.toFixed(2)})`);
    console.log(`  school evidence: ${result.school_evidence}; candidates: ${result.school_candidates.map((id) => schools.find((s) => s.id === id)?.name).join(", ") || "-"}`);
    console.log(`  ${school} · ${result.item_type} · ${result.gender} · size ${result.size_label ?? "?"} · condition ${result.condition}`);
    if (result.defects.length) console.log(`  defects: ${result.defects.join(", ")}`);
    if (result.privacy_flags.length) console.log(`  ⚠ privacy: ${result.privacy_flags.join(", ")}`);
    if (lowFields.length) console.log(`  check: ${lowFields.join(", ")}`);
    ok++;
  } catch (err) {
    console.log(`\n✘ ${item.name}: ${(err as Error).message}`);
  }
}
console.log(`\n${ok}/${items.length} items scanned. Compare against the real uniforms and note failures for the prompt.`);
