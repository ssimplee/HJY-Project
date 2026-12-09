import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LOW_CONFIDENCE, buildScanPrompt, enforceReviewFlags, lowConfidenceFields, overallConfidence, sanitiseSchoolId,
} from "../../lib/ai/scan-prompt.ts";
import type { School } from "../../lib/domain.ts";

const schools: School[] = [
  { id: "s-1", name: "Alpha Secondary", level: "secondary", colour_notes: "white shirt, navy shorts" },
  { id: "s-2", name: "Beta Primary", level: "primary", colour_notes: null },
];

test("prompt lists every school id with its notes", () => {
  const prompt = buildScanPrompt(schools);
  assert.match(prompt, /- s-1: Alpha Secondary \(secondary\)\. Look: white shirt, navy shorts/);
  assert.match(prompt, /- s-2: Beta Primary \(primary\)\. Look: no notes/);
  assert.match(prompt, /name_tag/);
  assert.match(prompt, /Do not fill in a hidden digit/);
  assert.match(prompt, /A visible label with illegible writing is not a readable size/);
  assert.match(prompt, /unmarked uniform garment[\s\S]*?Keep is_general_item = false/);
  assert.match(prompt, /partially legible characters[\s\S]*?leave school_id null/);
  assert.match(prompt, /personal name as a privacy flag, not as evidence of the school/);
  assert.match(prompt, /appear to show different items/);
  assert.match(prompt, /even a hand or reflection/);
  assert.match(prompt, /better to return null with low confidence than a plausible guess/);
  assert.match(prompt, /Replace any personal name with \[NAME\]/);
  assert.match(prompt, /field_evidence/);
  assert.match(prompt, /visible_label_text/);
  assert.match(prompt, /Calibration examples/);
});

test("prompt still works with no schools configured", () => {
  assert.match(buildScanPrompt([]), /always use null/);
});

test("overall confidence is the weakest field", () => {
  assert.equal(overallConfidence({
    school_confidence: 0.9, item_type_confidence: 0.95, gender_confidence: 0.8,
    size_confidence: 0.4, condition_confidence: 0.75, privacy_confidence: 0.9,
  }), 0.4);
});

test("fields below the threshold are flagged for staff", () => {
  assert.deepEqual(
    lowConfidenceFields({
      school_confidence: 0.5, item_type_confidence: LOW_CONFIDENCE, gender_confidence: 0.6,
      size_confidence: 0.69, condition_confidence: 0.9, privacy_confidence: 0.65,
    }),
    ["school", "gender", "size", "privacy"],
  );
  assert.deepEqual(lowConfidenceFields({
    school_confidence: 1, item_type_confidence: 1, gender_confidence: 1,
    size_confidence: 1, condition_confidence: 1, privacy_confidence: 1,
  }), []);
});

test("unknown or made-up school ids become null", () => {
  assert.equal(sanitiseSchoolId("s-1", schools), "s-1");
  assert.equal(sanitiseSchoolId("s-999", schools), null);
  assert.equal(sanitiseSchoolId(null, schools), null);
});

import { INFERRED_SCHOOL_MAX, capSchoolConfidence, sanitiseCandidates } from "../../lib/ai/scan-prompt.ts";

test("bag context is mentioned only when there is a previous school", () => {
  assert.doesNotMatch(buildScanPrompt(schools), /same donation bag/);
  assert.match(buildScanPrompt(schools, { previousSchool: { id: "s-1", name: "Alpha Secondary" } }), /same donation bag was from Alpha Secondary \(s-1\)/);
});

test("school guesses without a visible marking are capped so staff always check them", () => {
  assert.equal(capSchoolConfidence(0.95, "text_or_crest"), 0.95);
  for (const ev of ["colour_match", "bag_context", "none"] as const) {
    assert.equal(capSchoolConfidence(0.95, ev), INFERRED_SCHOOL_MAX);
    assert.ok(capSchoolConfidence(0.95, ev) < LOW_CONFIDENCE, "inferred school must show as Check this");
  }
  assert.equal(capSchoolConfidence(0.3, "colour_match"), 0.3);
});

test("candidates: only known ids, no duplicates, max 3", () => {
  assert.deepEqual(sanitiseCandidates(["s-2", "x", "s-2", "s-1"], schools), ["s-2", "s-1"]);
  const many = [1, 2, 3, 4].map((n) => ({ id: `k${n}` }));
  assert.equal(sanitiseCandidates(["k1", "k2", "k3", "k4"], many).length, 3);
});

test("mandatory review flags are added even if the model omits them", () => {
  assert.deepEqual(enforceReviewFlags({
    school_confidence: 0.6,
    item_type: "shirt",
    item_type_confidence: 0.9,
    gender: "boy",
    gender_confidence: 0.9,
    size_label: "M",
    size_confidence: 0.9,
    condition: "A",
    condition_confidence: 0.5,
    privacy_flags: ["name_tag"],
    privacy_confidence: 0.9,
    review_flags: [],
  }), ["school_unproven", "privacy_detected", "condition_uncertain"]);
});
