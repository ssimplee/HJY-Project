import { test } from "node:test";
import assert from "node:assert/strict";
import { fullSetFor, validateNeeds, type Need } from "../../lib/presets.ts";

const boy = { school_id: "s1", level: "S1", gender: "boy" as const, height_cm: 158, shoe_size: 7 };

test("full set for a Sec 1 boy is within every cap", () => {
  const set = fullSetFor(boy);
  assert.deepEqual(set.map((n) => [n.item_type, n.qty]), [["shirt", 3], ["shorts", 3], ["pe_top", 2], ["pe_bottom", 1], ["shoes", 1]]);
  assert.deepEqual(validateNeeds(set), []);
  assert.equal(set.find((n) => n.item_type === "shoes")!.school_id, null, "shoes are general items");
  assert.ok(set.filter((n) => n.item_type !== "shoes").every((n) => n.school_id === "s1"));
});

test("primary girls get pinafores, secondary girls skirts; no shoe size -> no shoes", () => {
  const p = fullSetFor({ school_id: "s2", level: "P3", gender: "girl", height_cm: 130 });
  assert.ok(p.some((n) => n.item_type === "pinafore"));
  assert.ok(!p.some((n) => n.item_type === "shoes"));
  const s = fullSetFor({ school_id: "s2", level: "S2", gender: "girl", height_cm: 155 }, true);
  assert.ok(s.some((n) => n.item_type === "skirt") && s.every((n) => n.size_up));
});

test("caps, duplicates and quantities are enforced (FR-42)", () => {
  const n = (item_type: Need["item_type"], qty: number): Need => ({ item_type, qty, gender: "boy", school_id: "s1", size_rank: 4, size_up: false });
  assert.deepEqual(validateNeeds([]), ["Choose at least one item."]);
  assert.match(validateNeeds([n("shirt", 4)]).join(), /Max 3 top/);
  assert.match(validateNeeds([n("shorts", 2), n("pants", 2)]).join(), /Max 3 bottom/);
  assert.match(validateNeeds([n("shirt", 1), n("shirt", 1)]).join(), /twice/);
  assert.match(validateNeeds([n("shirt", 0)]).join(), /at least 1/);
});
