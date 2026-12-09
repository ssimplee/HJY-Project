// Scan prompt + confidence rules (design-specs §5.3). Pure: unit-tested in tests/unit/scan-prompt.test.ts.
import type { School } from "../domain.ts";

/** Fields below this are highlighted amber on the review screen ("Check this"). */
export const LOW_CONFIDENCE = 0.7;

/** How the AI decided the school. Only a visible marking counts as proof. */
export const SCHOOL_EVIDENCE = ["text_or_crest", "colour_match", "bag_context", "none"] as const;
export type SchoolEvidence = (typeof SCHOOL_EVIDENCE)[number];

/** School guesses without a visible marking are capped here, so they always show as "Check this". */
export const INFERRED_SCHOOL_MAX = 0.6;

export const REVIEW_FLAGS = [
  "school_unproven", "item_uncertain", "fit_uncertain", "size_unreadable",
  "conflicting_markings", "privacy_detected", "privacy_uncertain", "condition_uncertain",
] as const;
export type ReviewFlag = (typeof REVIEW_FLAGS)[number];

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
Return JSON matching the schema. Use only what is visibly supported by the photos submitted in this scan.
Never invent text hidden by blur, glare, folds, fingers or cropping.

Uncertainty and evidence:
- It is better to return null with low confidence than a plausible guess. item_type, gender, size_label and
  condition may be null when the current photos do not support a safe answer.
- field_evidence must briefly state the visible cue and photo number for school, item type, size, condition
  and privacy. Report observations only, for example "Photo 2: M printed beside SIZE".
- visible_label_text must copy only genuinely visible label text. Preserve capitalization and punctuation.
  Replace any personal name with [NAME]; never return the actual name.
- review_flags must include every applicable concern so staff know exactly what to check.

Identification rules:
- If the item has no school marking and is a generic item (e.g. plain white school shoes, socks),
  set is_general_item = true and school_id = null.
- An unmarked uniform garment, such as plain school shorts or a skirt, still needs school review.
  Keep is_general_item = false. If all you can see is a solid fabric colour and an ordinary cut,
  set school_id to null and school_evidence to "none" unless you have valid bag context.
- Many Singapore school shirts look alike (white, metal buttons, epaulettes). Identify the school mainly from
  embroidered or printed text (often Chinese characters, e.g. 南洋, 南華, 华中) and the crest/badge; read the
  characters carefully and match them against the school notes.
- Use readable school text or distinctive crest details before garment style. Similar-looking embroidery or
  partially legible characters on a white shirt are not enough to claim "text_or_crest". If the marking
  cannot distinguish two schools, leave school_id null and flag school_unproven.
- school_evidence says how you decided: "text_or_crest" only if you can SEE the school's text or crest;
  "colour_match" only if a distinctive colour pattern or trim matches exactly one school's notes.
  A solid colour never qualifies, even if only one school's notes mention it.
  Use "bag_context" if you are relying on the previous item
  from the same bag and the colours do not contradict it; otherwise "none" with school_id null.
- Without "text_or_crest", school_confidence must be 0.6 or lower so staff check it.
- school_candidates: up to 3 school ids that could fit, most likely first (empty if you have no idea).
- Treat a stitched or handwritten personal name as a privacy flag, not as evidence of the school.
- size_label: copy the size exactly from the label. Do not fill in a hidden digit or convert between age,
  chest, waist, letter and shoe sizes. Ignore washing temperatures, fabric percentages and product codes.
  A visible label with illegible writing is not a readable size. Set size_label to null and add
  size_unreadable unless every character of the size is clear enough to quote in field_evidence.size.
  If two visible size markings disagree, use the clearest garment-size marking, lower size_confidence and
  explain the conflict in notes. Use null when the size itself is unreadable.
- Decide item_type from the whole garment, not from a generic care-label description. If the whole garment
  and label photo appear to show different items, lower item_type_confidence and say so in notes.
- gender describes the garment's labelled or visible fit, not the person donating or photographing it.
  Use "unisex" only when visible evidence supports it; otherwise use null with low confidence.
- condition: A = like new, B = visible wear but fine for school, C = torn, heavily stained or unwearable.
- Judge condition from the whole garment; do not treat shadows, folds or label wear as garment defects.
- Describe defects with visible location and severity. Do not infer odour, cleanliness or fabric strength.
  If lighting or coverage prevents assessment, use condition null and add "condition_uncertain".
- privacy_flags: "name_tag" if any personal name is visible anywhere, including handwriting on the care label;
  "person_in_photo" if any part of a person is visible, even a hand or reflection.
- Give independent, honest confidences between 0 and 1. Confidence measures visible support, not how common
  an answer seems.

Calibration examples (illustrative only; do not treat them as reference images):
1. Blurry white shirt with unreadable crest: school_id null, school_evidence "none", school confidence at most
   0.3 and "school_unproven". Do not choose the most common white-shirt school.
2. Plain shorts with no school marking: school_id null unless the allowed bag context is used; confidence stays
   at or below 0.6 and staff must check it.
3. Label clearly shows "M" while another visible marking says "38": preserve both in visible_label_text,
   choose a size only when justified, lower size confidence and add "conflicting_markings".
4. A handwritten child's name beside a size: visible_label_text uses [NAME], privacy_flags includes "name_tag",
   and the name is never used as school evidence.`;
}

export interface FieldConfidences {
  school_confidence: number;
  item_type_confidence: number;
  gender_confidence: number;
  size_confidence: number;
  condition_confidence: number;
  privacy_confidence: number;
}

/** Overall confidence is the weakest field: one unsure field means the item needs a check. */
export function overallConfidence(c: FieldConfidences): number {
  return Math.min(
    c.school_confidence, c.item_type_confidence, c.gender_confidence,
    c.size_confidence, c.condition_confidence, c.privacy_confidence,
  );
}

export function lowConfidenceFields(c: FieldConfidences): Array<"school" | "item_type" | "gender" | "size" | "condition" | "privacy"> {
  const out: Array<"school" | "item_type" | "gender" | "size" | "condition" | "privacy"> = [];
  if (c.school_confidence < LOW_CONFIDENCE) out.push("school");
  if (c.item_type_confidence < LOW_CONFIDENCE) out.push("item_type");
  if (c.gender_confidence < LOW_CONFIDENCE) out.push("gender");
  if (c.size_confidence < LOW_CONFIDENCE) out.push("size");
  if (c.condition_confidence < LOW_CONFIDENCE) out.push("condition");
  if (c.privacy_confidence < LOW_CONFIDENCE) out.push("privacy");
  return out;
}

/** Adds mandatory staff checks in code even when the model forgets a flag. */
export function enforceReviewFlags(input: {
  school_confidence: number; item_type: string | null; item_type_confidence: number;
  gender: string | null; gender_confidence: number; size_label: string | null; size_confidence: number;
  condition: string | null; condition_confidence: number; privacy_flags: string[]; privacy_confidence: number;
  review_flags: ReviewFlag[];
}): ReviewFlag[] {
  const flags = new Set(input.review_flags);
  if (input.school_confidence < LOW_CONFIDENCE) flags.add("school_unproven");
  if (!input.item_type || input.item_type_confidence < LOW_CONFIDENCE) flags.add("item_uncertain");
  if (!input.gender || input.gender_confidence < LOW_CONFIDENCE) flags.add("fit_uncertain");
  if (!input.size_label || input.size_confidence < LOW_CONFIDENCE) flags.add("size_unreadable");
  if (!input.condition || input.condition_confidence < LOW_CONFIDENCE) flags.add("condition_uncertain");
  if (input.privacy_flags.length) flags.add("privacy_detected");
  if (input.privacy_confidence < LOW_CONFIDENCE) flags.add("privacy_uncertain");
  return REVIEW_FLAGS.filter((flag) => flags.has(flag));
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
