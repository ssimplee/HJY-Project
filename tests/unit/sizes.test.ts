import { test } from "node:test";
import assert from "node:assert/strict";
import { ONE_SIZE, rankLabel, sizeFits, sizeRankForChild, sizeRankFromLabel } from "../../lib/sizes.ts";

test("letter sizes map to the shared scale", () => {
  const cases: [string, number][] = [["XXS", 1], ["xs", 2], ["S", 3], [" m ", 4], ["L", 5], ["XL", 6], ["2XL", 7], ["XXL", 7], ["3XL", 8]];
  for (const [label, rank] of cases) assert.equal(sizeRankFromLabel("shirt", label), rank, label);
});

test("numeric labels: age sizes, chest inches for tops, waist inches for bottoms", () => {
  assert.equal(sizeRankFromLabel("shirt", "10"), 3);   // age 10
  assert.equal(sizeRankFromLabel("shirt", "34"), 4);   // chest 34" -> M
  assert.equal(sizeRankFromLabel("shorts", "28"), 4);  // waist 28"
  assert.equal(sizeRankFromLabel("shorts", "W30"), 5);
  assert.equal(sizeRankFromLabel("skirt", "44"), 8);
});

test("shoes use the shoe size, socks are one size, unreadable labels are null", () => {
  assert.equal(sizeRankFromLabel("shoes", "UK 6.5"), 7);
  assert.equal(sizeRankFromLabel("socks", ""), ONE_SIZE);
  assert.equal(sizeRankFromLabel("shirt", ""), null);
  assert.equal(sizeRankFromLabel("shirt", "???"), null);
});

test("child sizes come from height / shoe size", () => {
  assert.equal(sizeRankForChild("shirt", { height_cm: 158 }), 5);
  assert.equal(sizeRankForChild("pinafore", { height_cm: 118 }), 1);
  assert.equal(sizeRankForChild("shoes", { height_cm: 158, shoe_size: 7 }), 7);
  assert.equal(sizeRankForChild("shoes", { height_cm: 158 }), null);
});

test("fit: exact, size-up by one, socks always", () => {
  assert.ok(sizeFits(4, 4, false));
  assert.ok(!sizeFits(4, 5, false));
  assert.ok(sizeFits(4, 5, true));
  assert.ok(!sizeFits(4, 6, true));
  assert.ok(!sizeFits(4, 3, true));
  assert.ok(sizeFits(4, ONE_SIZE, false));
  assert.ok(!sizeFits(4, null, true));
});

test("rank labels for families", () => {
  assert.equal(rankLabel("top", 4), "M");
  assert.equal(rankLabel("shoes", 6), "shoe size 6");
  assert.equal(rankLabel("bottom", null), "size unknown");
});
