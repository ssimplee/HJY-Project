// Human-friendly labels used across staff and family screens. Pure: unit-tested in tests/unit/labels.test.ts.

const ITEM_LABELS: Record<string, string> = {
  shirt: "Shirt", blouse: "Blouse", shorts: "Shorts", pants: "Long pants", skirt: "Skirt", pinafore: "Pinafore",
  pe_top: "PE top", pe_bottom: "PE bottom", shoes: "Shoes", socks: "Socks",
};

/** "pe_top" -> "PE top". Unknown values fall back to "Some value". */
export function itemLabel(type: string | null | undefined): string {
  if (!type) return "—";
  return ITEM_LABELS[type] ?? capitalise(type.replaceAll("_", " "));
}

/** "boy" -> "Boy", "unisex" -> "Unisex". */
export function genderLabel(gender: string | null | undefined): string {
  return gender ? capitalise(gender) : "—";
}

/** "pending_review" -> "Pending review". */
export function statusLabel(status: string | null | undefined): string {
  return status ? capitalise(status.replaceAll("_", " ")) : "—";
}

export function capitalise(text: string): string {
  return text ? text[0].toUpperCase() + text.slice(1) : text;
}

const LETTER_ORDER = ["XXS", "2XS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "XXXL", "3XL"];

/**
 * Sort size labels the way people read them: S, M, L, XL first; then numeric clothing sizes;
 * then shoe sizes; then "One size". Used by the inventory size filter.
 */
export function sortSizeLabels(labels: { label: string; isShoe: boolean }[]): { value: string; text: string }[] {
  const unique = new Map<string, { label: string; isShoe: boolean }>();
  for (const l of labels) if (l.label && !unique.has(l.label)) unique.set(l.label, l);

  const rank = ({ label, isShoe }: { label: string; isShoe: boolean }): [number, number, string] => {
    const upper = label.trim().toUpperCase();
    if (/^ONE ?SIZE$/.test(upper)) return [4, 0, upper];
    const num = Number.parseFloat(upper.replace(/[^\d.]/g, ""));
    if (isShoe) return [3, Number.isNaN(num) ? 0 : num, upper];
    const letter = LETTER_ORDER.indexOf(upper);
    if (letter !== -1) return [1, letter, upper];
    if (!Number.isNaN(num)) return [2, num, upper];
    return [5, 0, upper];
  };

  return [...unique.values()]
    .sort((a, b) => {
      const [ga, na, ta] = rank(a);
      const [gb, nb, tb] = rank(b);
      return ga - gb || na - nb || ta.localeCompare(tb);
    })
    .map((l) => ({ value: l.label, text: l.isShoe ? `Shoe ${l.label}` : l.label }));
}
