// Shared domain constants. Must match the Postgres enums in supabase/migrations/*_schema.sql
// (tests/unit/domain.test.ts checks this so they can't drift apart).

export const ITEM_TYPES = [
  "shirt", "blouse", "shorts", "pants", "skirt", "pinafore", "pe_top", "pe_bottom", "shoes", "socks",
] as const;
export const GENDERS = ["boy", "girl", "unisex"] as const;
export const CONDITIONS = ["A", "B", "C"] as const;
export const PRIVACY_FLAGS = ["name_tag", "person_in_photo"] as const;
export const PRIORITY_TIERS = ["P1", "P2", "P3"] as const;

export type ItemType = (typeof ITEM_TYPES)[number];
export type Gender = (typeof GENDERS)[number];
export type Condition = (typeof CONDITIONS)[number];
export type PrivacyFlag = (typeof PRIVACY_FLAGS)[number];

export interface School {
  id: string;
  name: string;
  level: "primary" | "secondary" | "jc";
  colour_notes: string | null;
}
