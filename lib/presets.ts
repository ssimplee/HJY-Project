// "Full set" presets and per-child caps (FR-31, FR-42). Pure: unit-tested in tests/unit/presets.test.ts.
import type { Gender, ItemType } from "./domain.ts";
import { SIZE_GROUP, sizeRankForChild } from "./sizes.ts";

/** Max items per child per request, by item type (FR-42). Bottoms share one cap. */
export const CAPS = { top: 3, bottom: 3, pe_top: 2, pe_bottom: 2, shoes: 1, socks: 3 } as const;
type CapKey = keyof typeof CAPS;

export function capKey(t: ItemType): CapKey {
  if (t === "pe_top" || t === "pe_bottom" || t === "shoes" || t === "socks") return t;
  return SIZE_GROUP[t] === "top" ? "top" : "bottom";
}

export interface Need {
  item_type: ItemType;
  gender: Gender;
  /** null = general item (shoes, socks), otherwise the child's school. */
  school_id: string | null;
  size_rank: number;
  qty: number;
  size_up: boolean;
}

export interface ChildForPreset {
  school_id: string;
  level: string; // 'P1'..'P6', 'S1'..'S5'
  gender: "boy" | "girl";
  height_cm: number | null;
  shoe_size?: number | null;
}

const isPrimary = (level: string) => level.startsWith("P");

/** The usual everyday set; schools differ slightly, families can edit it on the form. */
export function fullSetFor(child: ChildForPreset, sizeUp = false): Need[] {
  const items: [ItemType, number, boolean][] = // [type, qty, is school item]
    child.gender === "boy"
      ? [["shirt", 3, true], ["shorts", 3, true], ["pe_top", 2, true], ["pe_bottom", 1, true], ["shoes", 1, false]]
      : [["blouse", 3, true], [isPrimary(child.level) ? "pinafore" : "skirt", 3, true], ["pe_top", 2, true], ["pe_bottom", 1, true], ["shoes", 1, false]];

  return items.flatMap(([item_type, qty, school]) => {
    const size_rank = sizeRankForChild(item_type, child);
    if (size_rank == null) return []; // e.g. no shoe size given: leave shoes out
    return [{ item_type, gender: child.gender, school_id: school ? child.school_id : null, size_rank, qty, size_up: sizeUp }];
  });
}

/** Checks a request before it is saved: caps, one line per item type, sensible quantities. */
export function validateNeeds(needs: Need[]): string[] {
  const errors: string[] = [];
  if (needs.length === 0) errors.push("Choose at least one item.");
  const seen = new Set<string>();
  const perCap: Partial<Record<CapKey, number>> = {};
  for (const n of needs) {
    const key = `${n.item_type}|${n.school_id ?? "general"}`;
    if (seen.has(key)) errors.push(`${n.item_type} is listed twice.`);
    seen.add(key);
    if (!Number.isInteger(n.qty) || n.qty < 1) errors.push(`Quantity for ${n.item_type} must be at least 1.`);
    const k = capKey(n.item_type);
    perCap[k] = (perCap[k] ?? 0) + n.qty;
  }
  for (const [k, total] of Object.entries(perCap) as [CapKey, number][]) {
    if (total > CAPS[k]) errors.push(`Max ${CAPS[k]} ${k.replace("_", " ")} item(s) per child.`);
  }
  return errors;
}
