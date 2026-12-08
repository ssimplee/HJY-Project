// Uniform scan with Gemini vision (FR-10, FR-11). Server-side only: needs GEMINI_API_KEY.
import { GoogleGenAI, Type } from "@google/genai";
import { CONDITIONS, GENDERS, ITEM_TYPES, PRIVACY_FLAGS, type School } from "../domain.ts";
import { ScanResult } from "./schemas.ts";
import {
  SCHOOL_EVIDENCE, buildScanPrompt, capSchoolConfidence, lowConfidenceFields, overallConfidence, sanitiseCandidates,
  sanitiseSchoolId, type ScanContext,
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
    item_type: { type: Type.STRING, enum: [...ITEM_TYPES] },
    item_type_confidence: { type: Type.NUMBER },
    gender: { type: Type.STRING, enum: [...GENDERS] },
    size_label: { type: Type.STRING, nullable: true },
    size_confidence: { type: Type.NUMBER },
    condition: { type: Type.STRING, enum: [...CONDITIONS] },
    defects: { type: Type.ARRAY, items: { type: Type.STRING } },
    privacy_flags: { type: Type.ARRAY, items: { type: Type.STRING, enum: [...PRIVACY_FLAGS] } },
    notes: { type: Type.STRING },
  },
  required: [
    "school_id", "is_general_item", "school_confidence", "school_evidence", "school_candidates", "item_type", "item_type_confidence", "gender",
    "size_label", "size_confidence", "condition", "defects", "privacy_flags", "notes",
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
  const result = {
    ...parsed,
    school_id: sanitiseSchoolId(parsed.school_id, opts.schools),
    school_confidence: capSchoolConfidence(parsed.school_confidence, parsed.school_evidence),
    school_candidates: sanitiseCandidates(parsed.school_candidates, opts.schools),
  };
  return { result, overall: overallConfidence(result), lowFields: lowConfidenceFields(result), raw };
}
