import { notFound } from "next/navigation";
import Link from "next/link";
import { Badge, Card, PocBadge } from "@/components/ui/primitives";
import { createSupabaseServer } from "@/lib/supabase/server";
import { SIZE_GROUP, rankLabel } from "@/lib/sizes";
import type { ItemType } from "@/lib/domain";
import type { Need } from "@/lib/presets";

type Reserved = {
  status: string; reason: string; pickup_by: string | null;
  item_type: ItemType; school_id: string | null; size_rank: number | null; size_label: string | null;
};
type Estimate = { item_type: ItemType; size_rank: number; qty_needed: number; queue_ahead: number; inflow_per_week: number; estimate: string; reason: string; confidence: string };

const itemName = (value: string) => value.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());

export default async function RequestDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  const supabase = await createSupabaseServer();
  const { data: request } = await supabase.from("requests")
    .select("id, needs, status, fulfilment, collection_code, created_at, children(nickname)")
    .eq("id", id).maybeSingle();
  if (!request) notFound();
  const [{ data: estimateData }, { data: progressData, error: progressError }] = await Promise.all([
    supabase.rpc("wait_estimate", { p_request: id }),
    supabase.rpc("request_item_progress", { p_request: id }),
  ]);
  const estimates = (estimateData ?? []) as Estimate[];
  const reservations = (progressData ?? []) as Reserved[];
  const needs = request.needs as Need[];

  return (
    <div className="space-y-5">
      <header className="space-y-1"><Link href="/requests" className="text-sm text-primary hover:underline">Back to requests</Link><h1 className="text-xl font-semibold">{(request.children as unknown as { nickname: string } | null)?.nickname}&apos;s request</h1><p className="text-sm text-muted-foreground">Submitted {new Date(request.created_at).toLocaleString("en-SG")}</p></header>
      {created && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Request submitted. Available items were reserved; the rest are on the waitlist.</p>}

      {request.fulfilment === "collect" && request.collection_code && <Card className="space-y-1 bg-blue-50"><p className="text-xs font-medium uppercase tracking-wide text-blue-800">Collection code</p><p className="text-2xl font-bold tracking-wider text-blue-950">{request.collection_code}</p><p className="text-xs text-blue-800">Show this code when your items are ready.</p></Card>}
      {request.fulfilment === "deliver" && <Card className="flex items-center justify-between"><div><p className="font-medium">Subsidised delivery</p><p className="text-sm text-muted-foreground">Status updates appear below.</p></div><PocBadge /></Card>}

      <section className="space-y-3"><h2 className="font-semibold">Items</h2>{progressError ? <Card><p role="alert" className="text-sm text-red-800">Item progress could not be loaded. Refresh the page or try again shortly.</p></Card> : needs.map((need) => {
        const matches = reservations.filter((r) => r.item_type === need.item_type && r.school_id === need.school_id);
        const ready = matches.filter((r) => ["ready", "dispatched", "delivered", "collected"].includes(r.status));
        const reserved = matches.filter((r) => r.status === "reserved");
        const waiting = Math.max(0, need.qty - matches.filter((r) => !["expired", "cancelled"].includes(r.status)).length);
        const estimate = estimates.find((e) => e.item_type === need.item_type && e.size_rank === need.size_rank);
        const pickup = ready.map((r) => r.pickup_by).filter(Boolean).sort()[0];
        const progressedLabel = request.fulfilment === "deliver"
          ? ready.some((r) => r.status === "delivered") ? "delivered" : ready.some((r) => r.status === "dispatched") ? "dispatched" : "packed"
          : ready.some((r) => r.status === "collected") ? "collected" : "ready";
        return <Card key={`${need.item_type}-${need.school_id}`} className="space-y-2 p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-medium">{itemName(need.item_type)} × {need.qty}</p><p className="text-xs text-muted-foreground">{rankLabel(SIZE_GROUP[need.item_type], need.size_rank)}{need.size_up ? " · one size larger accepted" : ""}</p></div><div className="flex flex-wrap justify-end gap-1">{ready.length > 0 && <Badge tone="success">{ready.length} {progressedLabel}</Badge>}{reserved.length > 0 && <Badge className="bg-amber-100 text-amber-900">{reserved.length} reserved</Badge>}{waiting > 0 && <Badge>{waiting} waitlisted</Badge>}</div></div>{matches[0]?.reason && <p className="text-xs text-muted-foreground">Why: {matches[0].reason}</p>}{pickup && <p className="text-sm font-medium text-blue-800">Collect by {new Date(`${pickup}T00:00:00`).toLocaleDateString("en-SG")}</p>}{waiting > 0 && estimate && <div className="rounded-lg bg-muted p-2 text-xs"><p>Estimated wait: <strong>{estimate.estimate}</strong>{estimate.confidence === "low" ? " (low confidence)" : ""}</p><p className="text-muted-foreground">{estimate.reason}</p></div>}</Card>;
      })}</section>
    </div>
  );
}
