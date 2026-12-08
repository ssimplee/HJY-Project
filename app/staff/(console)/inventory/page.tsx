import { createSupabaseServer } from "@/lib/supabase/server";
import { InventoryTable, type InventoryRow } from "./inventory-table";

export default async function Page() {
  const supabase = await createSupabaseServer();
  const { data: items, error } = await supabase.from("uniform_items")
    .select("id, item_type, gender, size_label, size_rank, condition, status, priority_hold_until, confirmed_at, schools(name)")
    .order("created_at", { ascending: false });
  const rows: InventoryRow[] = (items ?? []).map((item) => ({
    ...item,
    school: (item.schools as unknown as { name: string } | null)?.name ?? "General item",
  }));
  return <div className="space-y-5"><header><h1 className="text-2xl font-semibold">Inventory</h1><p className="text-sm text-muted-foreground">Live stock across every school and status.</p></header>{error ? <p role="alert" className="text-sm text-destructive">Could not load inventory.</p> : <InventoryTable rows={rows} />}</div>;
}
