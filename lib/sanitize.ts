// Simple input clean-up for free-text fields (names, sizes, defects, addresses, reasons, chat).
// Pure: unit-tested in tests/unit/sanitize.test.ts.
//
// Why this is enough here: React escapes everything it renders (no raw HTML anywhere), and Supabase
// sends values as parameters (no SQL is built from strings). So we only need to remove invisible /
// control characters, tidy whitespace, block angle brackets in short labels, and cap length.

// Control characters (except tab/newline), zero-width characters and bidirectional overrides,
// which can hide or reorder text when it's displayed.
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩﻿]/g;

/** One-line text: invisible chars removed, whitespace collapsed, trimmed, length-capped. */
export function cleanLine(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.normalize("NFKC").replace(INVISIBLE, "").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Multi-line text (e.g. a delivery address): keeps single line breaks, max 3 in a row collapsed to 2. */
export function cleanMultiline(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFKC")
    .replace(/\r\n?/g, "\n")
    .replace(INVISIBLE, "")
    .split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

/** Short labels (nicknames, size labels) never need < or > — reject them rather than store markup. */
export function hasAngleBrackets(value: string): boolean {
  return /[<>]/.test(value);
}
