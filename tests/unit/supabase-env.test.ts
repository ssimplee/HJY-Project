import { test } from "node:test";
import assert from "node:assert/strict";
import { supabasePublicConfig } from "../../lib/supabase/env.ts";

test("returns the config when URL and anon key are set", () => {
  assert.deepEqual(
    supabasePublicConfig({ NEXT_PUBLIC_SUPABASE_URL: " http://127.0.0.1:54321 ", NEXT_PUBLIC_SUPABASE_ANON_KEY: "abc" }),
    { url: "http://127.0.0.1:54321", anonKey: "abc" },
  );
});

test("returns null when either value is missing or blank (app still starts)", () => {
  assert.equal(supabasePublicConfig({}), null);
  assert.equal(supabasePublicConfig({ NEXT_PUBLIC_SUPABASE_URL: "http://x", NEXT_PUBLIC_SUPABASE_ANON_KEY: "" }), null);
  assert.equal(supabasePublicConfig({ NEXT_PUBLIC_SUPABASE_URL: "  ", NEXT_PUBLIC_SUPABASE_ANON_KEY: "abc" }), null);
});
