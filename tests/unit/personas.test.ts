import { test } from "node:test";
import assert from "node:assert/strict";
import { PERSONAS, isPersonaKey, priorityTierFor } from "../../lib/mock/personas.ts";

test("FAS families are P1 regardless of income band", () => {
  for (const incomeBand of ["low", "mid", "high"] as const)
    assert.equal(priorityTierFor({ isFas: true, incomeBand }), "P1");
});

test("low income without FAS is P2, everyone else P3", () => {
  assert.equal(priorityTierFor({ isFas: false, incomeBand: "low" }), "P2");
  assert.equal(priorityTierFor({ isFas: false, incomeBand: "mid" }), "P3");
  assert.equal(priorityTierFor({ isFas: false, incomeBand: "high" }), "P3");
});

test("demo personas map to the tiers the demo script expects", () => {
  assert.equal(priorityTierFor(PERSONAS.fas_family.myinfo), "P1");
  assert.equal(priorityTierFor(PERSONAS.low_income.myinfo), "P2");
  assert.equal(priorityTierFor(PERSONAS.general.myinfo), "P3");
});

test("only known persona keys are accepted from the form", () => {
  assert.ok(isPersonaKey("general"));
  for (const v of ["admin", "toString", "__proto__", "", null, 1]) assert.equal(isPersonaKey(v), false, String(v));
});
