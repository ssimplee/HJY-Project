import { test } from "node:test";
import assert from "node:assert/strict";
import { genderLabel, itemLabel, sortSizeLabels, statusLabel } from "../../lib/labels.ts";

test("labels read naturally", () => {
  assert.equal(itemLabel("pe_top"), "PE top");
  assert.equal(itemLabel("pants"), "Long pants");
  assert.equal(itemLabel(null), "—");
  assert.equal(genderLabel("boy"), "Boy");
  assert.equal(genderLabel("unisex"), "Unisex");
  assert.equal(statusLabel("pending_review"), "Pending review");
});

test("size filter: letters in order, then numbers, then shoes, then one size", () => {
  const sorted = sortSizeLabels([
    { label: "XL", isShoe: false }, { label: "4", isShoe: true }, { label: "One size", isShoe: false },
    { label: "M", isShoe: false }, { label: "8", isShoe: true }, { label: "S", isShoe: false },
    { label: "32", isShoe: false }, { label: "L", isShoe: false }, { label: "5", isShoe: true }, { label: "M", isShoe: false },
  ]);
  assert.deepEqual(sorted.map((s) => s.text), ["S", "M", "L", "XL", "32", "Shoe 4", "Shoe 5", "Shoe 8", "One size"]);
  assert.equal(sorted.find((s) => s.text === "Shoe 4")!.value, "4", "filter value stays the real label");
});
