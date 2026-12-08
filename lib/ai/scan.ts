// Uniform scan with Gemini vision (FR-10, FR-11). Server-side only: needs GEMINI_API_KEY.
import { GoogleGenAI, Type } from "@google/genai";
import { CONDITIONS, GENDERS, ITEM_TYPES, PRIVACY_FLAGS, type School } from "../domain.ts";
import { ScanResult } from "./schemas.ts";
import {
  REVIEW_FLAGS, SCHOOL_EVIDENCE, buildScanPrompt, capSchoolConfidence, enforceReviewFlags, lowConfidenceFields,
  overallConfidence, sanitiseCandidates, sanitiseSchoolId, type ScanContext,
} from "./scan-prompt.ts";

export interface ScanImage { mimeType: string; base64: string }

export interface ScanOutcome {
  result: ScanResult;
  overall: number;
  lowFields: ReturnType<typeof lowConfidenceFields>;
  raw: unknown;
}

// Gemini's schema format, mirroring the Zod ScanResult.
const responseSchema = {
  type: Type.OBJECT,
  properties: {
    school_id: { type: Type.STRING, nullable: true },
    is_general_item: { type: Type.BOOLEAN },
    school_confidence: { type: Type.NUMBER },
    school_evidence: { type: Type.STRING, enum: [...SCHOOL_EVIDENCE] },
    school_candidates: { type: Type.ARRAY, items: { type: Type.STRING } },
    item_type: { type: Type.STRING, enum: [...ITEM_TYPES], nullable: true },
    item_type_confidence: { type: Type.NUMBER },
    gender: { type: Type.STRING, enum: [...GENDERS], nullable: true },
    gender_confidence: { type: Type.NUMBER },
    size_label: { type: Type.STRING, nullable: true },
    size_confidence: { type: Type.NUMBER },
    visible_label_text: { type: Type.STRING, nullable: true },
    condition: { type: Type.STRING, enum: [...CONDITIONS], nullable: true },
    condition_confidence: { type: Type.NUMBER },
    defects: { type: Type.ARRAY, items: { type: Type.STRING } },
    privacy_flags: { type: Type.ARRAY, items: { type: Type.STRING, enum: [...PRIVACY_FLAGS] } },
    privacy_confidence: { type: Type.NUMBER },
    field_evidence: {
      type: Type.OBJECT,
      properties: {
        school: { type: Type.STRING }, item_type: { type: Type.STRING }, size: { type: Type.STRING },
        condition: { type: Type.STRING }, privacy: { type: Type.STRING },
      },
      required: ["school", "item_type", "size", "condition", "privacy"],
    },
    review_flags: { type: Type.ARRAY, items: { type: Type.STRING, enum: [...REVIEW_FLAGS] } },
    notes: { type: Type.STRING },
  },
  required: [
    "school_id", "is_general_item", "school_confidence", "school_evidence", "school_candidates", "item_type", "item_type_confidence", "gender",
    "gender_confidence", "size_label", "size_confidence", "visible_label_text", "condition", "condition_confidence", "defects",
    "privacy_flags", "privacy_confidence", "field_evidence", "review_flags", "notes",
  ],
};

export async function scanUniform(opts: {
  images: ScanImage[];
  schools: School[];
  context?: ScanContext;
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
}): Promise<ScanOutcome> {
  const apiKey = opts.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  if (opts.images.length < 1 || opts.images.length > 2) throw new Error("Send 1-2 photos (garment, then label)");

  const ai = new GoogleGenAI({ apiKey });
  const call = ai.models.generateContent({
    model: opts.model ?? process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
    contents: [{
      role: "user",
      parts: [
        { text: buildScanPrompt(opts.schools, opts.context) },
        ...opts.images.map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.base64 } })),
      ],
    }],
    config: { temperature: 0.2, responseMimeType: "application/json", responseSchema },
  });

  // Fallback rule (NFR-04): give up after the timeout so staff can fill in manually.
  // Image requests can take longer than a small text request on venue Wi-Fi, so leave
  // enough time for Gemini to finish before falling back to manual entry.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("AI timed out")), opts.timeoutMs ?? 45_000);
  });
  const response = await Promise.race([call, timeout]).finally(() => clearTimeout(timer));

  const raw: unknown = JSON.parse(response.text ?? "null");
  const parsed = ScanResult.parse(raw);
  const schoolConfidence = capSchoolConfidence(parsed.school_confidence, parsed.school_evidence);
  const result = {
    ...parsed,
    school_id: parsed.is_general_item || parsed.school_evidence === "none"
      ? null
      : sanitiseSchoolId(parsed.school_id, opts.schools),
    school_confidence: schoolConfidence,
    school_candidates: sanitiseCandidates(parsed.school_candidates, opts.schools),
    visible_label_text: parsed.privacy_flags.includes("name_tag")
      ? "[NAME REDACTED — check the private original photo]"
      : parsed.visible_label_text,
    review_flags: enforceReviewFlags({ ...parsed, school_confidence: schoolConfidence }),
  };
  return { result, overall: overallConfidence(result), lowFields: lowConfidenceFields(result), raw };
}
