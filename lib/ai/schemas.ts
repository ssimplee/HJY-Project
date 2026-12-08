// Zod schemas for AI output (design-specs §5.2). Shared by /api/scan (Day 2) and scripts/scan-test.ts.
import { z } from "zod";
import { CONDITIONS, GENDERS, ITEM_TYPES, PRIVACY_FLAGS } from "../domain.ts";
import { REVIEW_FLAGS, SCHOOL_EVIDENCE } from "./scan-prompt.ts";

const confidence = z.number().min(0).max(1);

export const ScanResult = z.object({
  school_id: z.string().nullable(),
  is_general_item: z.boolean(),
  school_confidence: confidence,
  school_evidence: z.enum(SCHOOL_EVIDENCE),
  school_candidates: z.array(z.string()).max(5),
  item_type: z.enum(ITEM_TYPES).nullable(),
  item_type_confidence: confidence,
  gender: z.enum(GENDERS).nullable(),
  gender_confidence: confidence,
  size_label: z.string().nullable(),
  size_confidence: confidence,
  visible_label_text: z.string().max(400).nullable(),
  condition: z.enum(CONDITIONS).nullable(),
  condition_confidence: confidence,
  defects: z.array(z.string()),
  privacy_flags: z.array(z.enum(PRIVACY_FLAGS)),
  privacy_confidence: confidence,
  field_evidence: z.object({
    school: z.string().max(200),
    item_type: z.string().max(200),
    size: z.string().max(200),
    condition: z.string().max(200),
    privacy: z.string().max(200),
  }),
  review_flags: z.array(z.enum(REVIEW_FLAGS)),
  notes: z.string().max(400),
});
export type ScanResult = z.infer<typeof ScanResult>;
