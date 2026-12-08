import Link from "next/link";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui/primitives";

export default async function Page() {
  const supabase = await createSupabaseServer();
  const { data: requests } = await supabase.from("requests")
    .select("id, status, fulfilment, created_at, children(nickname), reservations(status)")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-5">
      <header><h1 className="text-xl font-semibold">My requests</h1><p className="text-sm text-muted-foreground">Track what is reserved, ready, or still on the waitlist.</p></header>
      {requests?.length ? <div className="space-y-3">{requests.map((request) => {
        const reservations = request.reservations as unknown as { status: string }[];
        const ready = reservations.filter((r) => ["ready", "dispatched"].includes(r.status)).length;
        return <Link key={request.id} href={`/requests/${request.id}`} className="block"><Card className="space-y-2 hover:border-primary"><div className="flex items-center justify-between gap-2"><p className="font-medium">{(request.children as unknown as { nickname: string } | null)?.nickname}&apos;s uniforms</p><Badge tone={ready ? "success" : "neutral"}>{ready ? `${ready} ready` : request.status.replace("_", " ")}</Badge></div><p className="text-xs text-muted-foreground">Requested {new Date(request.created_at).toLocaleDateString("en-SG")} · {request.fulfilment === "collect" ? "Hub collection" : "Delivery"}</p></Card></Link>;
      })}</div> : <Card className="text-sm text-muted-foreground">No requests yet. Use the Request tab to get started.</Card>}
    </div>
  );
}
