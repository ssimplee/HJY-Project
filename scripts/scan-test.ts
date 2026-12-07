// Day 1 check for Person A: does Gemini read our real uniforms well enough?
//
// 1. Put photos in scripts/photos/<item-name>/ — 1.jpg = whole garment, 2.jpg = label (optional).
//    (scripts/photos is git-ignored: labels can carry children's names.)
// 2. Fill GEMINI_API_KEY in .env.local. With local Supabase running, the real school list is used.
// 3. npm run scan:test
import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { School } from "../lib/domain.ts";
import { scanUniform } from "../lib/ai/scan.ts";

const PHOTOS = join(import.meta.dirname, "photos");
const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

async function loadSchools(): Promise<School[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.warn("! Supabase not configured: scanning without a school list (school will be null).");
    return [];
  }
  const { data, error } = await createClient(url, key).from("schools").select("id, name, level, colour_notes");
  if (error) {
    console.warn(`! Could not load schools (${error.message}). Is \`npx supabase start\` running?`);
    return [];
  }
  return data as School[];
}

const schools = await loadSchools();
const items = (await readdir(PHOTOS, { withFileTypes: true })).filter((d) => d.isDirectory());
if (items.length === 0) {
  console.error(`No item folders in ${PHOTOS}. Create e.g. scripts/photos/shirt-1/1.jpg`);
  process.exit(1);
}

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
