import { createSupabaseServer } from "@/lib/supabase/server";
import { InventoryTable, type InventoryRow } from "./inventory-table";

const DONE: Record<string, string> = {
  edited: "Item updated.",
  "edited-reserved": "Item updated and reserved straight away for a family on the waitlist.",
  removed: "Item removed from stock.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  const supabase = await createSupabaseServer();
  const { data: items, error } = await supabase.from("uniform_items")
    .select("id, item_type, gender, size_label, size_rank, condition, status, priority_hold_until, confirmed_at, schools(name)")
    .order("created_at", { ascending: false });
  const rows: InventoryRow[] = (items ?? []).map((item) => ({
    ...item,
    school: (item.schools as unknown as { name: string } | null)?.name ?? "General item",
  }));
  return <div className="space-y-5"><header><h1 className="text-2xl font-semibold">Inventory</h1><p className="text-sm text-muted-foreground">Live stock across every school and status. Available items can be edited or removed.</p></header>{done && DONE[done] && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-900">{DONE[done]}</p>}{error ? <p role="alert" className="text-sm text-destructive">Could not load inventory.</p> : <InventoryTable rows={rows} />}</div>;
}
