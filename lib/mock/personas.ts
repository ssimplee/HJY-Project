// Mock Singpass / Myinfo personas (FR-03, FR-04). Pure: unit-tested in tests/unit/personas.test.ts.
// Real version: parent's Singpass via Myinfo for income, FAS status confirmed by the school.

export type PriorityTier = "P1" | "P2" | "P3";
export type IncomeBand = "low" | "mid" | "high";

export interface MyinfoData {
  name: string;
  incomeBand: IncomeBand;
  isFas: boolean;
}

export const PERSONAS = {
  fas_family: {
    label: "Family on school financial assistance",
    myinfo: { name: "Tan Mei Ling", incomeBand: "low", isFas: true },
  },
  low_income: {
    label: "Lower-income family",
    myinfo: { name: "Rahman bin Yusof", incomeBand: "low", isFas: false },
  },
  general: {
    label: "General family",
    myinfo: { name: "Lim Wei Jie", incomeBand: "mid", isFas: false },
  },
} as const satisfies Record<string, { label: string; myinfo: MyinfoData }>;

export type PersonaKey = keyof typeof PERSONAS;

export function isPersonaKey(value: unknown): value is PersonaKey {
  return typeof value === "string" && Object.hasOwn(PERSONAS, value);
}

/** FAS first, then lower income, then everyone else. */
export function priorityTierFor(data: Pick<MyinfoData, "incomeBand" | "isFas">): PriorityTier {
  if (data.isFas) return "P1";
  if (data.incomeBand === "low") return "P2";
  return "P3";
}
