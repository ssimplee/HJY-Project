import { test } from "node:test";
import assert from "node:assert/strict";
import { GENERAL_ITEM, checkPhoto, parseReview } from "../../lib/review.ts";

const schoolIds = ["s-hci", "s-nyps"];
const valid = {
  school: "s-hci", item_type: "shirt", gender: "boy", size_label: " M ", condition: "A", defects: "stain on cuff, , loose button ",
};

test("valid review becomes a clean DB update", () => {
  const r = parseReview(valid, { privacyFlags: [], schoolIds });
  assert.deepEqual(r, {
    ok: true,
    update: { school_id: "s-hci", item_type: "shirt", gender: "boy", size_label: "M", condition: "A", defects: ["stain on cuff", "loose button"] },
  });
});

test("general items have no school", () => {
  const r = parseReview({ ...valid, school: GENERAL_ITEM, item_type: "shoes", gender: "unisex" }, { privacyFlags: [], schoolIds });
  assert.ok(r.ok && r.update.school_id === null);
});

test("missing fields are reported per field", () => {
  const r = parseReview({ school: "", item_type: "", gender: "", size_label: "", condition: "" }, { privacyFlags: [], schoolIds });
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(Object.keys(r.errors).sort(), ["condition", "gender", "item_type", "school", "size_label"]);
});

test("unknown school id and made-up enum values are rejected", () => {
  const r = parseReview({ ...valid, school: "s-evil", item_type: "hat" }, { privacyFlags: [], schoolIds });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.match(r.errors.school, /Unknown/);
    assert.ok(r.errors.item_type);
  }
});

test("grade C cannot be confirmed into stock (FR-15)", () => {
  const r = parseReview({ ...valid, condition: "C" }, { privacyFlags: [], schoolIds });
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.errors.condition, /Reject/);
});

test("privacy-flagged items can never be confirmed from the form, even with a tick (FR-14)", () => {
  for (const flags of [["name_tag"], ["person_in_photo"], ["name_tag", "person_in_photo"]]) {
    const r = parseReview({ ...valid, privacy_ok: "on" }, { privacyFlags: flags, schoolIds });
    assert.equal(r.ok, false, flags.join());
    if (!r.ok) assert.match(r.errors.privacy, /Retake the photos/);
  }
});

test("photo checks: required, type, size", () => {
  assert.match(checkPhoto(null)!, /photo/);
  assert.match(checkPhoto({ type: "image/jpeg", size: 0 })!, /photo/);
  assert.match(checkPhoto({ type: "application/pdf", size: 10 })!, /JPG/);
  assert.match(checkPhoto({ type: "image/png", size: 6 * 1024 * 1024 })!, /large/);
  assert.equal(checkPhoto({ type: "image/webp", size: 1000 }), null);
});

test("size labels and defects are cleaned; markup in sizes is rejected", () => {
  const r = parseReview({ ...valid, size_label: " M​ ", defects: " stain\u0007 on cuff ,  " }, { privacyFlags: [], schoolIds });
  assert.ok(r.ok && r.update.size_label === "M" && r.update.defects.join("|") === "stain on cuff");
  const bad = parseReview({ ...valid, size_label: "<b>M</b>" }, { privacyFlags: [], schoolIds });
  assert.ok(!bad.ok && /< or >/.test(bad.errors.size_label));
});
