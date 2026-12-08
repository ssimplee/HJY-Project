import { Truck, Search, Handshake } from "lucide-react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Badge, Card, Input, Label, PocBadge } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { collectRequest, deliverRequest, dispatchRequest } from "./actions";
import { itemLabel } from "@/lib/labels";

type HandoverReservation = { id: string; status: string; uniform_items: { item_type: string | null; size_label: string | null; schools: { name: string } | null } | null };

const DONE: Record<string, string> = {
  collect_request: "Collection completed.",
  dispatch_request: "Delivery marked as dispatched.",
  deliver_request: "Delivery completed and its address was deleted.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string; done?: string; count?: string; error?: string }> }) {
  const { code, done, count, error } = await searchParams;
  const supabase = await createSupabaseServer();
  const normalisedCode = code?.trim().toUpperCase();
  const { data: collection } = normalisedCode
    ? await supabase.from("requests")
      .select("id, collection_code, child_id, children(nickname, family_id), reservations(id, status, uniform_items(item_type, size_label, schools(name)))")
      .eq("collection_code", normalisedCode).eq("fulfilment", "collect").maybeSingle()
    : { data: null };
  const familyId = (collection?.children as unknown as { family_id: string } | null)?.family_id;
  const { data: family } = familyId
    ? await supabase.from("family_directory").select("display_name").eq("id", familyId).maybeSingle()
    : { data: null };
  const { data: deliveries } = await supabase.from("requests")
    .select("id, delivery_address, children(nickname), reservations!inner(id, status, uniform_items(item_type, size_label))")
    .eq("fulfilment", "deliver").in("reservations.status", ["ready", "dispatched"])
    .order("created_at");

  const collectionReservations = (collection?.reservations ?? []) as unknown as HandoverReservation[];
  const readyToCollect = collectionReservations.filter((r) => r.status === "ready");

  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-semibold">Handover</h1><p className="text-sm text-muted-foreground">Check identity for collections and track proof-of-concept deliveries.</p></header>
      {done && DONE[done] && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-900">{DONE[done]} {count} item(s) updated.</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-900">{error}</p>}

      <section className="space-y-3">
        <h2 className="font-semibold">Hub collection</h2>
        <Card><form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end"><div className="flex-1 space-y-1"><Label htmlFor="code">Collection code</Label><Input id="code" name="code" defaultValue={normalisedCode} placeholder="PD-ABC123" required /></div><Button><Search className="size-4" /> Find collection</Button></form></Card>
        {normalisedCode && !collection && <Card className="text-sm text-muted-foreground">No collection request found for {normalisedCode}.</Card>}
        {collection && <Card className="space-y-4"><div><p className="text-sm text-muted-foreground">Check this name against photo ID</p><p className="text-xl font-semibold">{family?.display_name ?? "Family name unavailable"}</p><p className="text-sm">Child: {(collection.children as unknown as { nickname: string } | null)?.nickname}</p></div><ul className="divide-y divide-border rounded-lg border border-border">{collectionReservations.map((reservation) => <li key={reservation.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm"><span>{reservation.uniform_items?.schools?.name ?? "General"} · {itemLabel(reservation.uniform_items?.item_type)}</span><Badge tone={reservation.status === "ready" ? "success" : "neutral"}>{reservation.status}</Badge></li>)}</ul><form action={collectRequest}><input type="hidden" name="request_id" value={collection.id} /><Button className="w-full" disabled={!readyToCollect.length}><Handshake className="size-4" /> ID checked — mark {readyToCollect.length} collected</Button></form></Card>}
      </section>

      <section className="space-y-3"><div className="flex items-center gap-2"><h2 className="font-semibold">Home delivery</h2><PocBadge /></div>{deliveries?.length ? <div className="grid gap-4 lg:grid-cols-2">{deliveries.map((request) => {
        const reservations = request.reservations as unknown as HandoverReservation[];
        const dispatched = reservations.some((r) => r.status === "dispatched");
        return <Card key={request.id} className="space-y-3"><div><p className="font-medium">{(request.children as unknown as { nickname: string } | null)?.nickname}&apos;s delivery</p><p className="text-sm text-muted-foreground">{request.delivery_address ?? "Address cleared"}</p></div><p className="text-sm">{reservations.length} item(s) · <strong>{dispatched ? "Dispatched" : "Ready"}</strong></p><form action={dispatched ? deliverRequest : dispatchRequest}><input type="hidden" name="request_id" value={request.id} /><Button className="w-full" variant={dispatched ? "default" : "outline"}><Truck className="size-4" /> {dispatched ? "Mark delivered" : "Mark dispatched"}</Button></form></Card>;
      })}</div> : <Card className="text-sm text-muted-foreground">No deliveries are ready right now.</Card>}</section>
    </div>
  );
}
