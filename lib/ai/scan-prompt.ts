// Scan prompt + confidence rules (design-specs §5.3). Pure: unit-tested in tests/unit/scan-prompt.test.ts.
import type { School } from "../domain.ts";

/** Fields below this are highlighted amber on the review screen ("Check this"). */
export const LOW_CONFIDENCE = 0.7;

export function buildScanPrompt(schools: School[]): string {
  const list = schools.length
    ? schools.map((s) => `- ${s.id}: ${s.name} (${s.level}). Look: ${s.colour_notes ?? "no notes"}`).join("\n")
    : "- (no schools configured: always use null)";

  return `You are helping staff at a school-uniform donation hub in Singapore sort donated items.
Photo 1 shows the whole item; photo 2 (if any) shows its label.

Schools (choose ONLY from these ids, or null):
${list}

Return JSON matching the schema. Rules:
- If the item has no school marking and is a generic item (e.g. plain white school shoes, socks),
  set is_general_item = true and school_id = null.
- Many Singapore school shirts look alike (white, metal buttons, epaulettes). Identify the school mainly from
  embroidered or printed text (often Chinese characters, e.g. 南洋, 南華, 华中) and the crest/badge; read the
  characters carefully and match them against the school notes.
- Do not guess the school from colour alone if no crest or school text is visible (plain shorts, skirts and
  pinafores usually have none); use null with low confidence so staff choose it.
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

/** The model may only pick a known school; anything else becomes null (staff then choose). */
export function sanitiseSchoolId(id: string | null, schools: Pick<School, "id">[]): string | null {
  return id && schools.some((s) => s.id === id) ? id : null;
}
