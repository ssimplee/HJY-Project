// Zod schemas for AI output (design-specs §5.2). Shared by /api/scan (Day 2) and scripts/scan-test.ts.
import { z } from "zod";
import { CONDITIONS, GENDERS, ITEM_TYPES, PRIVACY_FLAGS } from "../domain.ts";
import { SCHOOL_EVIDENCE } from "./scan-prompt.ts";

const confidence = z.number().min(0).max(1);

export const ScanResult = z.object({
  school_id: z.string().nullable(),
  is_general_item: z.boolean(),
  school_confidence: confidence,
  school_evidence: z.enum(SCHOOL_EVIDENCE),
  school_candidates: z.array(z.string()).max(5),
  item_type: z.enum(ITEM_TYPES),
  item_type_confidence: confidence,
  gender: z.enum(GENDERS),
  size_label: z.string().nullable(),
  size_confidence: confidence,
  condition: z.enum(CONDITIONS),
  defects: z.array(z.string()),
  privacy_flags: z.array(z.enum(PRIVACY_FLAGS)),
  notes: z.string().max(200),
});
export type ScanResult = z.infer<typeof ScanResult>;
