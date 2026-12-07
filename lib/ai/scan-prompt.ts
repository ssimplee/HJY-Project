// Scan prompt + confidence rules (design-specs §5.3). Pure: unit-tested in tests/unit/scan-prompt.test.ts.
import type { School } from "../domain.ts";

/** Fields below this are highlighted amber on the review screen ("Check this"). */
export const LOW_CONFIDENCE = 0.7;

/** How the AI decided the school. Only a visible marking counts as proof. */
export const SCHOOL_EVIDENCE = ["text_or_crest", "colour_match", "bag_context", "none"] as const;
export type SchoolEvidence = (typeof SCHOOL_EVIDENCE)[number];

/** School guesses without a visible marking are capped here, so they always show as "Check this". */
export const INFERRED_SCHOOL_MAX = 0.6;

export interface ScanContext {
  /** School of the item staff confirmed just before this one (same donation bag, usually). */
  previousSchool?: Pick<School, "id" | "name"> | null;
}

export function buildScanPrompt(schools: School[], context: ScanContext = {}): string {
  const list = schools.length
    ? schools.map((s) => `- ${s.id}: ${s.name} (${s.level}). Look: ${s.colour_notes ?? "no notes"}`).join("\n")
    : "- (no schools configured: always use null)";
  const bag = context.previousSchool
    ? `\nContext: the previous item staff confirmed from this same donation bag was from ${context.previousSchool.name} (${context.previousSchool.id}). Donors usually give one school's uniforms together.\n`
    : "";

  return `You are helping staff at a school-uniform donation hub in Singapore sort donated items.
Photo 1 shows the whole item; photo 2 (if any) shows its label.

Schools (choose ONLY from these ids, or null):
${list}
${bag}
Return JSON matching the schema. Rules:
- If the item has no school marking and is a generic item (e.g. plain white school shoes, socks),
  set is_general_item = true and school_id = null.
- Many Singapore school shirts look alike (white, metal buttons, epaulettes). Identify the school mainly from
  embroidered or printed text (often Chinese characters, e.g. 南洋, 南華, 华中) and the crest/badge; read the
  characters carefully and match them against the school notes.
- school_evidence says how you decided: "text_or_crest" only if you can SEE the school's text or crest;
  "colour_match" if an unmarked item's colours/details match exactly one school's notes (e.g. bottoms whose
  colour matches that school's piping or embroidery); "bag_context" if you are relying on the previous item
  from the same bag and the colours do not contradict it; otherwise "none" with school_id null.
- Without "text_or_crest", school_confidence must be 0.6 or lower so staff check it.
- school_candidates: up to 3 school ids that could fit, most likely first (empty if you have no idea).
- size_label: copy exactly what the label says; null if unreadable.
- condition: A = like new, B = visible wear but fine for school, C = torn, heavily stained or unwearable.
- privacy_flags: "name_tag" if any personal name is visible; "person_in_photo" if any part of a person is visible.
- Give honest confidences between 0 and 1.`;
}

export interface FieldConfidences {
  school_confidence: number;
  item_type_confidence: number;
  size_confidence: number;
}

/** Overall confidence is the weakest field: one unsure field means the item needs a check. */
export function overallConfidence(c: FieldConfidences): number {
  return Math.min(c.school_confidence, c.item_type_confidence, c.size_confidence);
}

export function lowConfidenceFields(c: FieldConfidences): Array<"school" | "item_type" | "size"> {
  const out: Array<"school" | "item_type" | "size"> = [];
  if (c.school_confidence < LOW_CONFIDENCE) out.push("school");
  if (c.item_type_confidence < LOW_CONFIDENCE) out.push("item_type");
  if (c.size_confidence < LOW_CONFIDENCE) out.push("size");
  return out;
}

/** Enforces the cap in code too, in case the model ignores the prompt. */
export function capSchoolConfidence(confidence: number, evidence: SchoolEvidence): number {
  return evidence === "text_or_crest" ? confidence : Math.min(confidence, INFERRED_SCHOOL_MAX);
}

/** Keeps only known school ids, without duplicates, max 3. */
export function sanitiseCandidates(ids: string[], schools: Pick<School, "id">[]): string[] {
  return [...new Set(ids)].filter((id) => schools.some((s) => s.id === id)).slice(0, 3);
}

/** The model may only pick a known school; anything else becomes null (staff then choose). */
export function sanitiseSchoolId(id: string | null, schools: Pick<School, "id">[]): string | null {
  return id && schools.some((s) => s.id === id) ? id : null;
}
