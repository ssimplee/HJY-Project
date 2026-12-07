import { test } from "node:test";
import assert from "node:assert/strict";
import {
  LOW_CONFIDENCE, buildScanPrompt, lowConfidenceFields, overallConfidence, sanitiseSchoolId,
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
});

test("prompt still works with no schools configured", () => {
  assert.match(buildScanPrompt([]), /always use null/);
});

test("overall confidence is the weakest field", () => {
  assert.equal(overallConfidence({ school_confidence: 0.9, item_type_confidence: 0.95, size_confidence: 0.4 }), 0.4);
});

test("fields below the threshold are flagged for staff", () => {
  assert.deepEqual(
    lowConfidenceFields({ school_confidence: 0.5, item_type_confidence: LOW_CONFIDENCE, size_confidence: 0.69 }),
    ["school", "size"],
  );
  assert.deepEqual(lowConfidenceFields({ school_confidence: 1, item_type_confidence: 1, size_confidence: 1 }), []);
});

test("unknown or made-up school ids become null", () => {
  assert.equal(sanitiseSchoolId("s-1", schools), "s-1");
  assert.equal(sanitiseSchoolId("s-999", schools), null);
  assert.equal(sanitiseSchoolId(null, schools), null);
});
