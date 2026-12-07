// Size matching (design-specs §6.3). Pure: unit-tested in tests/unit/sizes.test.ts.
//
// Labels differ between schools (S/M/L, chest or waist inches, age sizes), so every label is turned
// into a size_rank on one shared scale per item group. Matching then compares ranks.
// The bands are a reasonable starting point; staff can always correct the size on review.
import type { ItemType } from "./domain.ts";

export type SizeGroup = "top" | "bottom" | "shoes" | "socks";

export const SIZE_GROUP: Record<ItemType, SizeGroup> = {
  shirt: "top", blouse: "top", pe_top: "top",
  shorts: "bottom", pants: "bottom", skirt: "bottom", pinafore: "bottom", pe_bottom: "bottom",
  shoes: "shoes", socks: "socks",
};

/** Rank 1..8 on the clothes scale. */
const LETTERS: Record<string, number> = {
  XXS: 1, "2XS": 1, XS: 2, S: 3, M: 4, L: 5, XL: 6, XXL: 7, "2XL": 7, XXXL: 8, "3XL": 8,
};

/** Upper bounds per rank (rank = index + 1); values above the last bound are rank 8. */
const CHEST_IN = [28, 30, 32, 34, 36, 38, 40];
const WAIST_IN = [22, 24, 26, 28, 30, 32, 34];
const AGE = [6, 8, 10, 12, 14, 16, 18];
const HEIGHT_CM = [120, 130, 140, 150, 160, 170, 180];

const bandRank = (value: number, bounds: number[]) => {
  const i = bounds.findIndex((b) => value <= b);
  return i === -1 ? bounds.length + 1 : i + 1;
};

/** Socks are one size: rank 0 matches every request. */
export const ONE_SIZE = 0;

/**
 * size_rank for a label as printed, or null when it can't be read (staff then fix the label).
 * Numbers <= 18 are treated as age sizes; bigger numbers as chest (tops) or waist (bottoms) inches.
 */
export function sizeRankFromLabel(itemType: ItemType, label: string | null | undefined): number | null {
  const group = SIZE_GROUP[itemType];
  if (group === "socks") return ONE_SIZE;
  const raw = (label ?? "").trim().toUpperCase().replace(/\s+/g, "");
  if (!raw) return null;

  const num = raw.match(/\d+(\.\d+)?/)?.[0];
  if (group === "shoes") return num ? Math.round(Number(num)) : null;

  const letters = raw.replace(/[^A-Z0-9]/g, "").match(/^(\dXL|X{0,3}[SL]|XXS|M)/)?.[0];
  if (letters && LETTERS[letters]) return LETTERS[letters];
  if (!num) return null;
  const n = Number(num);
  if (n <= 18) return bandRank(n, AGE);
  return bandRank(n, group === "top" ? CHEST_IN : WAIST_IN);
}

/** Suggested size_rank for a child, from height (tops/bottoms) or shoe size. */
export function sizeRankForChild(itemType: ItemType, child: { height_cm: number | null; shoe_size?: number | null }): number | null {
  const group = SIZE_GROUP[itemType];
  if (group === "socks") return ONE_SIZE;
  if (group === "shoes") return child.shoe_size ? Math.round(child.shoe_size) : null;
  return child.height_cm ? bandRank(child.height_cm, HEIGHT_CM) : null;
}

/** Item fits a need: same rank, or one up when the family asked to size up. Socks fit everyone. */
export function sizeFits(needRank: number, itemRank: number | null, sizeUp: boolean): boolean {
  if (itemRank === ONE_SIZE || needRank === ONE_SIZE) return true;
  if (itemRank == null) return false;
  return itemRank === needRank || (sizeUp && itemRank === needRank + 1);
}

/** Friendly name for a rank, shown to families ("about size M"). */
export function rankLabel(group: SizeGroup, rank: number | null): string {
  if (rank == null) return "size unknown";
  if (group === "socks") return "one size";
  if (group === "shoes") return `shoe size ${rank}`;
  return ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"][rank - 1] ?? `size ${rank}`;
}
