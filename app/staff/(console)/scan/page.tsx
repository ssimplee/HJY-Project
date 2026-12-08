import Link from "next/link";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui/primitives";
import { ScanForm } from "./scan-form";
import { getBagSchoolId } from "@/lib/staff-bag";
import { Button } from "@/components/ui/button";
import { newBag } from "./actions";
import { itemLabel } from "@/lib/labels";

const DONE_MESSAGES: Record<string, string> = {
  confirmed: "Item confirmed and added to stock.",
  reserved: "Item confirmed and reserved straight away for a family on the waitlist.",
  held: "Item confirmed and held 48h for priority families (this size is in short supply).",
  rejected: "Item rejected (send for textile recycling).",
};

export default async function ScanPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  const supabase = await createSupabaseServer();
  const { data: pending } = await supabase
    .from("uniform_items")
    .select("id, item_type, size_label, created_at, schools(name)")
    .eq("status", "pending_review")
    .order("created_at", { ascending: false })
    .limit(20);
  const bagId = await getBagSchoolId();
  const { data: bagSchool } = bagId
    ? await supabase.from("schools").select("name").eq("id", bagId).maybeSingle()
    : { data: null };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Scan donations</h1>
        <p className="text-sm text-muted-foreground">Photograph each item. AI fills in the details; you check and confirm.</p>
      </header>

      {done && DONE_MESSAGES[done] && (
        <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-900">{DONE_MESSAGES[done]}</p>
      )}

      {bagSchool && (
        <form action={newBag} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-4 py-2 text-sm">
          <span>Current bag: <strong>{bagSchool.name}</strong>. Unmarked items will be matched to it (you still confirm).</span>
          <Button variant="outline" size="sm">Start new bag</Button>
        </form>
      )}

      <ScanForm aiEnabled={Boolean(process.env.GEMINI_API_KEY)} />

      <section className="space-y-2">
        <h2 className="font-semibold">Waiting for review ({pending?.length ?? 0})</h2>
        {pending?.length ? (
          <ul className="space-y-2">
            {pending.map((item) => (
              <li key={item.id}>
                <Link href={`/staff/review/${item.id}`}>
                  <Card className="flex items-center justify-between p-3 hover:border-primary">
                    <span className="text-sm">
                      {(item.schools as unknown as { name: string } | null)?.name ?? "School?"} · {item.item_type ? itemLabel(item.item_type) : "item?"} · size {item.size_label ?? "?"}
                    </span>
                    <Badge tone="poc">Review</Badge>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing waiting. Scan an item to start.</p>
        )}
      </section>
    </div>
  );
}
