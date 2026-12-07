// Guards against the TypeScript constants and the Postgres enums drifting apart.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CONDITIONS, GENDERS, ITEM_TYPES, PRIORITY_TIERS } from "../../lib/domain.ts";

const dir = join(import.meta.dirname, "../../supabase/migrations");
const sql = readdirSync(dir).filter((f) => f.endsWith(".sql")).map((f) => readFileSync(join(dir, f), "utf8")).join("\n");

function enumValues(name: string): string[] {
  const m = sql.match(new RegExp(`create type public\\.${name}\\s+as enum \\(([^)]*)\\)`, "i"));
  assert.ok(m, `enum ${name} not found in migrations`);
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

test("item types match the database enum", () => assert.deepEqual(enumValues("item_type"), [...ITEM_TYPES]));
test("genders match the database enum", () => assert.deepEqual(enumValues("gender_fit"), [...GENDERS]));
test("conditions match the database enum", () => assert.deepEqual(enumValues("condition_grade"), [...CONDITIONS]));
test("priority tiers match the database enum", () => assert.deepEqual(enumValues("priority_tier"), [...PRIORITY_TIERS]));
