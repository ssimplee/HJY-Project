import Link from "next/link";
import { Boxes, PackageCheck, ScanLine, Handshake, TimerReset } from "lucide-react";
import { Badge, Card, PocBadge } from "@/components/ui/primitives";
import { Button, buttonVariants } from "@/components/ui/button";
import { createSupabaseServer } from "@/lib/supabase/server";
import { releaseHoldsNow, runExpiryNow } from "./actions";

const DONE: Record<string, string> = { release_holds: "Expired priority holds released", expire_reservations: "Past-due collections expired" };

export default async function StaffDashboard({ searchParams }: { searchParams: Promise<{ done?: string; count?: string; error?: string }> }) {
  const { done, count, error } = await searchParams;
  const supabase = await createSupabaseServer();
  const [{ data: metrics }, review, packing, handover] = await Promise.all([
    supabase.from("impact_metrics").select("*").maybeSingle(),
    supabase.from("uniform_items").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
    supabase.from("reservations").select("id", { count: "exact", head: true }).eq("status", "reserved"),
    supabase.from("reservations").select("id", { count: "exact", head: true }).eq("status", "ready"),
  ]);
  const counters = [
    ["Items received", metrics?.items_received ?? 0], ["Items given out", metrics?.items_given_out ?? 0],
    ["Families served", metrics?.families_served ?? 0], ["Priority families served", metrics?.priority_families_served ?? 0],
  ];
  const work = [
    { label: "Waiting for review", value: review.count ?? 0, href: "/staff/scan", icon: ScanLine },
    { label: "Items to pack", value: packing.count ?? 0, href: "/staff/packing", icon: PackageCheck },
    { label: "Ready for handover", value: handover.count ?? 0, href: "/staff/handover", icon: Handshake },
  ];
  return (
    <div className="space-y-6">
    <h1 className="font-display text-3xl font-semibold">Dashboard</h1>
      {done && DONE[done] && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-900">{DONE[done]}: {count} item(s).</p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-900">{error}</p>}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {counters.map(([label, value]) => (
          <Card key={label}>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="font-display text-4xl font-semibold text-primary">{value}</p>
          </Card>
        ))}
      </section>
          <section className="space-y-3"><h2 className="font-semibold">Today</h2><div className="grid gap-3 md:grid-cols-3">{work.map(({ label, value, href, icon: Icon }) => <Link key={label} href={href}><Card className="flex items-center justify-between hover:border-primary"><span className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-full bg-primary/10"><Icon className="size-5 text-primary" aria-hidden /></span>{label}</span><Badge>{value}</Badge></Card></Link>)}</div></section>
      {process.env.DEMO_MODE === "true" && <Card className="space-y-3"><div className="flex items-center gap-2"><h2 className="font-semibold">Demo controls</h2><PocBadge /></div><p className="text-sm text-muted-foreground">Run scheduled maintenance immediately during the demo.</p><div className="flex flex-wrap gap-2"><form action={releaseHoldsNow}><Button variant="outline"><Boxes className="size-4" /> Release holds now</Button></form><form action={runExpiryNow}><Button variant="outline"><TimerReset className="size-4" /> Run expiry now</Button></form><Link href="/staff/gaps" className={buttonVariants({ variant: "outline" })}>View stock gaps</Link></div></Card>}
    </div>
  );
}
