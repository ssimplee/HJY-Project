// Child profile rules (FR-30). Pure: unit-tested in tests/unit/children.test.ts. No photos of children, ever.
import { z } from "zod";
import { cleanLine, hasAngleBrackets } from "./sanitize.ts";

export const PRIMARY_LEVELS = ["P1", "P2", "P3", "P4", "P5", "P6"] as const;
export const SECONDARY_LEVELS = ["S1", "S2", "S3", "S4", "S5", "JC1", "JC2"] as const;

export function levelsFor(schoolLevel: string): readonly string[] {
  return schoolLevel === "primary" ? PRIMARY_LEVELS : SECONDARY_LEVELS;
}

const optionalNumber = (min: number, max: number, msg: string) =>
  z.preprocess((v) => (v === "" || v == null ? null : Number(v)), z.number({ message: msg }).min(min, msg).max(max, msg).nullable());

const ChildInput = z.object({
  nickname: z.preprocess((v) => cleanLine(v, 60), z.string()
    .min(1, "Enter a nickname (no full name needed).")
    .max(30, "Keep it under 30 characters.")
    .refine((v) => !hasAngleBrackets(v), "Nicknames can't contain < or >.")),
  school_id: z.string().min(1, "Choose the school."),
  level: z.string().min(1, "Choose the level."),
  gender: z.enum(["boy", "girl"], { message: "Choose boy or girl." }),
  height_cm: z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)),
    z.number({ message: "Enter height in cm." }).int("Whole cm only.").min(90, "Height must be 90–210 cm.").max(210, "Height must be 90–210 cm.")),
  shoe_size: optionalNumber(1, 15, "Shoe size must be 1–15 (UK)."),
});

export type ChildRow = {
  nickname: string; school_id: string; level: string; gender: "boy" | "girl"; height_cm: number; shoe_size: number | null;
};

export function parseChild(
  fields: Record<string, string | undefined>,
  schools: { id: string; level: string }[],
): { ok: true; child: ChildRow } | { ok: false; errors: Record<string, string> } {
  const parsed = ChildInput.safeParse(fields);
  const errors: Record<string, string> = {};
  if (!parsed.success) for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;

  const school = schools.find((s) => s.id === fields.school_id);
  if (fields.school_id && !school) errors.school_id = "Unknown school.";
  if (school && fields.level && !levelsFor(school.level).includes(fields.level)) {
    errors.level = "That level doesn't exist at this school.";
  }
  if (!parsed.success || Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, child: { ...parsed.data, shoe_size: parsed.data.shoe_size ?? null } };
}
