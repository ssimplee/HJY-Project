import { test } from "node:test";
import assert from "node:assert/strict";
import { levelsFor, parseChild } from "../../lib/children.ts";

const schools = [{ id: "pri", level: "primary" }, { id: "sec", level: "secondary" }];
const ok = { nickname: " Ah Boy ", school_id: "sec", level: "S1", gender: "boy", height_cm: "158", shoe_size: "" };

test("valid child is cleaned up", () => {
  assert.deepEqual(parseChild(ok, schools), {
    ok: true, child: { nickname: "Ah Boy", school_id: "sec", level: "S1", gender: "boy", height_cm: 158, shoe_size: null },
  });
  const withShoes = parseChild({ ...ok, shoe_size: "6.5" }, schools);
  assert.ok(withShoes.ok && withShoes.child.shoe_size === 6.5);
});

test("levels must exist at the chosen school", () => {
  assert.deepEqual(levelsFor("primary").at(-1), "P6");
  const r = parseChild({ ...ok, school_id: "pri", level: "S1" }, schools);
  assert.ok(!r.ok && /level/.test(r.errors.level));
});

test("bad input is reported per field", () => {
  const r = parseChild({ nickname: "", school_id: "nope", level: "", gender: "x", height_cm: "300", shoe_size: "40" }, schools);
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(Object.keys(r.errors).sort(), ["gender", "height_cm", "level", "nickname", "school_id", "shoe_size"]);
});

test("height is required and must be whole cm", () => {
  for (const h of ["", "abc", "150.5"]) assert.equal(parseChild({ ...ok, height_cm: h }, schools).ok, false, h);
});

test("nicknames are cleaned and can't carry markup", () => {
  const r = parseChild({ ...ok, nickname: "  Ah​ Boy  " }, schools);
  assert.ok(r.ok && r.child.nickname === "Ah Boy");
  const bad = parseChild({ ...ok, nickname: "<img src=x onerror=alert(1)>" }, schools);
  assert.ok(!bad.ok && /< or >/.test(bad.errors.nickname));
});
