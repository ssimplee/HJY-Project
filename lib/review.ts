// Validation for the staff review form (FR-12–15). Pure: unit-tested in tests/unit/review.test.ts.
import { z } from "zod";
import { CONDITIONS, GENDERS, ITEM_TYPES } from "./domain.ts";
import { cleanLine, hasAngleBrackets } from "./sanitize.ts";

export const GENERAL_ITEM = "general";

export const PRIVACY_BLOCK_MESSAGE =
  "This photo failed the privacy check. Retake the photos (no people, name tags removed) so the AI can check them again, or reject the item.";

/** Allowed photo types and size for scanning (matches the storage bucket limits). */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export function checkPhoto(file: { type: string; size: number } | null): string | null {
  if (!file || file.size === 0) return "Take or choose a photo.";
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return "Photos must be JPG, PNG or WebP.";
  if (file.size > MAX_PHOTO_BYTES) return "Photo is too large (max 5 MB).";
  return null;
}

const ReviewInput = z.object({
  school: z.string().min(1, "Choose the school, or General item."),
  item_type: z.enum(ITEM_TYPES, { message: "Choose the item type." }),
  gender: z.enum(GENDERS, { message: "Choose boy, girl or unisex." }),
  size_label: z.preprocess((v) => cleanLine(v, 40), z.string()
    .min(1, "Enter the size from the label.")
    .max(20, "Size is too long (max 20 characters).")
    .refine((v) => !hasAngleBrackets(v), "Size can't contain < or >.")),
  condition: z.enum(CONDITIONS, { message: "Choose a condition grade." }),
  defects: z.preprocess((v) => cleanLine(v ?? "", 300), z.string()),
});

export interface ReviewUpdate {
  school_id: string | null;
  item_type: (typeof ITEM_TYPES)[number];
  gender: (typeof GENDERS)[number];
  size_label: string;
  condition: (typeof CONDITIONS)[number];
  defects: string[];
}

export type ReviewResult =
  | { ok: true; update: ReviewUpdate }
  | { ok: false; errors: Record<string, string> };

/**
 * Turns the submitted review form into a DB update.
 * Items with privacy flags (name tag / person in photo) can never be confirmed from this form:
 * staff must retake the photos so the AI can re-check them (a tick box is not proof).
 */
export function parseReview(
  fields: Record<string, string | undefined>,
  opts: { privacyFlags: string[]; schoolIds: string[] },
): ReviewResult {
  const parsed = ReviewInput.safeParse(fields);
  const errors: Record<string, string> = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
  }
  const school = fields.school ?? "";
  if (school && school !== GENERAL_ITEM && !opts.schoolIds.includes(school)) {
    errors.school = "Unknown school.";
  }
  if (fields.condition === "C") {
    errors.condition = "Grade C items can't be given out. Use Reject (textile recycling) instead.";
  }
  if (opts.privacyFlags.length > 0) {
    errors.privacy = PRIVACY_BLOCK_MESSAGE;
  }
  if (!parsed.success || Object.keys(errors).length) return { ok: false, errors };

  const d = parsed.data;
  return {
    ok: true,
    update: {
      school_id: d.school === GENERAL_ITEM ? null : d.school,
      item_type: d.item_type,
      gender: d.gender,
      size_label: d.size_label,
      condition: d.condition,
      defects: d.defects.split(",").map((s) => s.trim()).filter(Boolean),
    },
  };
}
