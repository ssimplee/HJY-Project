import { AlertTriangle } from "lucide-react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui/primitives";
import { rankLabel, SIZE_GROUP } from "@/lib/sizes";
import type { ItemType } from "@/lib/domain";
import { genderLabel, itemLabel } from "@/lib/labels";

type Gap = { school_id: string; school_name: string; item_type: ItemType; gender: string; size_rank: number; qty_waiting: number; available: number };

export default async function Page() {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.from("stock_gaps").select("*").order("qty_waiting", { ascending: false });
  const gaps = (data ?? []) as Gap[];
  return (
    <div className="space-y-5">
      <header><h1 className="text-2xl font-semibold">Stock gaps</h1><p className="text-sm text-muted-foreground">Waitlisted combinations with no matching stock. Use this list for donation drives.</p></header>
      {error ? <p role="alert" className="text-sm text-destructive">Could not load stock gaps.</p> : gaps.length ? <div className="grid gap-3 xl:grid-cols-2">{gaps.map((gap) => <Card key={`${gap.school_id}-${gap.item_type}-${gap.gender}-${gap.size_rank}`} className="flex items-start justify-between gap-4"><div className="flex gap-3"><span className="rounded-lg bg-amber-100 p-2 text-amber-900"><AlertTriangle className="size-5" /></span><div><p className="font-medium">{gap.school_name}</p><p className="text-sm">{itemLabel(gap.item_type)} · {genderLabel(gap.gender)} · {rankLabel(SIZE_GROUP[gap.item_type], gap.size_rank)}</p><p className="text-xs text-muted-foreground">No matching available items</p></div></div><Badge className="bg-red-100 text-red-900">{gap.qty_waiting} waiting</Badge></Card>)}</div> : <Card className="text-sm text-muted-foreground">No complete stock gaps right now.</Card>}
    </div>
  );
}
