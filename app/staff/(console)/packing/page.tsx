import { PackageCheck } from "lucide-react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Badge, Card, PocBadge } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { markRequestReady } from "./actions";
import { itemLabel } from "@/lib/labels";

type PackReservation = { id: string; uniform_items: { item_type: string | null; size_label: string | null; schools: { name: string } | null } | null };

export default async function Page({ searchParams }: { searchParams: Promise<{ ready?: string; error?: string }> }) {
  const { ready, error } = await searchParams;
  const supabase = await createSupabaseServer();
  const { data: requests } = await supabase.from("requests")
    .select("id, fulfilment, collection_code, created_at, children(nickname), reservations!inner(id, status, uniform_items(item_type, size_label, schools(name)))")
    .eq("reservations.status", "reserved")
    .order("created_at");

  return (
    <div className="space-y-5">
      <header><h1 className="text-2xl font-semibold">Packing</h1><p className="text-sm text-muted-foreground">Pack reserved items, then notify the family that they are ready.</p></header>
      {ready && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-900">Marked {ready} item(s) ready and notified the family.</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-900">Could not mark ready: {error}</p>}
      {requests?.length ? <div className="grid gap-4 xl:grid-cols-2">{requests.map((request) => {
        const reservations = request.reservations as unknown as PackReservation[];
        const child = (request.children as unknown as { nickname: string } | null)?.nickname ?? "Child";
        return <Card key={request.id} className="space-y-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{child}&apos;s request</p><p className="text-xs text-muted-foreground">{request.fulfilment === "collect" ? `Collection ${request.collection_code ?? ""}` : "Home delivery"}</p></div>{request.fulfilment === "deliver" ? <PocBadge /> : <Badge>{reservations.length} item(s)</Badge>}</div><ul className="divide-y divide-border rounded-lg border border-border">{reservations.map((reservation) => <li key={reservation.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm"><span>{reservation.uniform_items?.schools?.name ?? "General"} · {itemLabel(reservation.uniform_items?.item_type)}</span><span className="text-muted-foreground">{reservation.uniform_items?.size_label ?? "size?"}</span></li>)}</ul><form action={markRequestReady}><input type="hidden" name="request_id" value={request.id} /><Button className="w-full"><PackageCheck className="size-4" /> Mark batch ready</Button></form></Card>;
      })}</div> : <Card className="text-sm text-muted-foreground">Nothing to pack right now.</Card>}
    </div>
  );
}
