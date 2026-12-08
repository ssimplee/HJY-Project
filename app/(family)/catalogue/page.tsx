import Link from "next/link";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui/primitives";
import { buttonVariants } from "@/components/ui/button";
import { genderLabel, itemLabel } from "@/lib/labels";
import { BackLink } from "@/components/back-link";

const selectClass = "min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-sm";

export default async function CataloguePage({ searchParams }: { searchParams: Promise<{ school?: string; item?: string }> }) {
  const { school = "all", item = "all" } = await searchParams;
  const supabase = await createSupabaseServer();
  const [{ data: schools }, { data: catalogue }] = await Promise.all([
    supabase.from("schools").select("id, name").order("name"),
    supabase.from("catalogue").select("id, school_id, school_name, item_type, gender, size_label, condition, held_for_priority_until").order("school_name"),
  ]);
  const filtered = (catalogue ?? []).filter((row) =>
    (school === "all" || (school === "general" ? !row.school_id : row.school_id === school)) &&
    (item === "all" || row.item_type === item));
  const itemTypes = [...new Set((catalogue ?? []).map((row) => row.item_type).filter(Boolean))] as string[];

  return <div className="space-y-5"><BackLink href="/home">Back to home</BackLink><header><h1 className="text-xl font-semibold">Available catalogue</h1><p className="text-sm text-muted-foreground">Browse stock without donor details. Request items through your child&apos;s form.</p></header><Card><form className="grid gap-2 sm:grid-cols-2"><select name="school" aria-label="School" defaultValue={school} className={selectClass}><option value="all">All schools</option><option value="general">General items</option>{schools?.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select><select name="item" aria-label="Item type" defaultValue={item} className={selectClass}><option value="all">All item types</option>{itemTypes.map((value) => <option key={value} value={value}>{itemLabel(value)}</option>)}</select><button className={buttonVariants({ className: "sm:col-span-2" })}>Apply filters</button></form></Card>{filtered.length ? <div className="space-y-3">{filtered.map((row) => { const held = row.held_for_priority_until && new Date(row.held_for_priority_until) > new Date(); return <Card key={row.id} className="flex items-start justify-between gap-3 p-4"><div><p className="font-medium">{itemLabel(row.item_type)}</p><p className="text-sm text-muted-foreground">{row.school_name ?? "General item"} · {genderLabel(row.gender)} · size {row.size_label ?? "unknown"}</p><p className="text-xs text-muted-foreground">Condition {row.condition}</p></div>{held ? <Badge tone="priority">Held for priority until {new Date(row.held_for_priority_until!).toLocaleString("en-SG")}</Badge> : <Badge tone="success">Available</Badge>}</Card>; })}</div> : <Card className="text-sm text-muted-foreground">No available items match these filters.</Card>}<Link href="/request" className={buttonVariants({ variant: "outline", className: "w-full" })}>Request uniforms</Link></div>;
}
