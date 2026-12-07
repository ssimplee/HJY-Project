// Reads the school rows out of supabase/seed.sql so `npm run scan:test` works without a database.
// Pure: unit-tested in tests/unit/seed-schools.test.ts (which also guards the seed's format).
import type { School } from "./domain.ts";

/** SQL string literal, with '' escapes; adjacent literals split by newlines are concatenated (Postgres rule). */
const LIT = String.raw`'(?:[^']|'')*'`;
const ROW = new RegExp(String.raw`\(\s*(${LIT})\s*,\s*(${LIT})\s*,\s*((?:${LIT}\s*)+)\)`, "g");

const unquote = (lit: string) => lit.slice(1, -1).replace(/''/g, "'");
const joinLiterals = (chunk: string) => [...chunk.matchAll(new RegExp(LIT, "g"))].map((m) => unquote(m[0])).join("");

export function parseSeedSchools(sql: string): School[] {
  const block = sql.match(/insert into public\.schools[\s\S]*?;\s*$/m)?.[0] ?? "";
  return [...block.matchAll(ROW)].map((m, i) => ({
    id: `seed-${i + 1}`,
    name: unquote(m[1]),
    level: unquote(m[2]) as School["level"],
    colour_notes: joinLiterals(m[3]),
  }));
}
