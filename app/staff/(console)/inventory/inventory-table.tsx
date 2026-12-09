"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Download, RefreshCw } from "lucide-react";
import writeXlsxFile from "write-excel-file/browser";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/primitives";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { genderLabel, itemLabel, sortSizeLabels, statusLabel } from "@/lib/labels";

export type InventoryRow = {
  id: string; item_type: string | null; gender: string | null; size_label: string | null;
  size_rank: number | null; condition: string | null; status: string; priority_hold_until: string | null;
  confirmed_at: string | null; school: string;
};

const selectClass = "min-h-10 rounded-lg border border-border bg-background px-3 py-2 text-sm";

export function InventoryTable({ rows }: { rows: InventoryRow[] }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [school, setSchool] = useState("all");
  const [item, setItem] = useState("all");
  const [size, setSize] = useState("all");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    const supabase = createSupabaseBrowser();
    const channel = supabase.channel("staff-inventory")
      .on("postgres_changes", { event: "*", schema: "public", table: "uniform_items" }, () => startRefresh(() => router.refresh()))
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [router]);

  const values = (key: keyof InventoryRow) => [...new Set(rows.map((row) => String(row[key] ?? "")).filter(Boolean))].sort();
  const sizeOptions = useMemo(() => sortSizeLabels(rows.filter((r) => r.size_label).map((r) => ({ label: r.size_label!, isShoe: r.item_type === "shoes" }))), [rows]);
  const filtered = useMemo(() => rows.filter((row) =>
    (school === "all" || row.school === school) &&
    (item === "all" || row.item_type === item) &&
    (size === "all" || row.size_label === size) &&
    (status === "all" || row.status === status),
  ), [rows, school, item, size, status]);

  const exportRows = async () => {
    const data = [
      ["School", "Item", "Gender", "Size", "Condition", "Status", "Priority hold until", "Confirmed"],
      ...filtered.map((row) => [row.school, row.item_type ? itemLabel(row.item_type) : "", row.gender ? genderLabel(row.gender) : "", row.size_label ?? "", row.condition ?? "", statusLabel(row.status), row.priority_hold_until ? new Date(row.priority_hold_until).toLocaleString("en-SG") : "", row.confirmed_at ? new Date(row.confirmed_at).toLocaleString("en-SG") : ""]),
    ];
    await writeXlsxFile(data).toFile(`UniShare-inventory-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <select aria-label="Filter by school" className={selectClass} value={school} onChange={(e) => setSchool(e.target.value)}><option value="all">All schools</option>{values("school").map((v) => <option key={v}>{v}</option>)}</select>
        <select aria-label="Filter by item" className={selectClass} value={item} onChange={(e) => setItem(e.target.value)}><option value="all">All items</option>{values("item_type").map((v) => <option key={v} value={v}>{itemLabel(v)}</option>)}</select>
        <select aria-label="Filter by size" className={selectClass} value={size} onChange={(e) => setSize(e.target.value)}><option value="all">All sizes</option>{sizeOptions.map((o) => <option key={o.value} value={o.value}>{o.text}</option>)}</select>
        <select aria-label="Filter by status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option>{values("status").map((v) => <option key={v} value={v}>{statusLabel(v)}</option>)}</select>
        <Button type="button" variant="outline" onClick={exportRows} disabled={!filtered.length}><Download className="size-4" /> Export .xlsx</Button>
      </Card>
      <div className="flex items-center justify-between text-sm text-muted-foreground"><span>{filtered.length} of {rows.length} items</span>{refreshing && <span className="flex items-center gap-1"><RefreshCw className="size-3 animate-spin" /> Updating live</span>}</div>
      <div className="overflow-x-auto rounded-xl border border-border bg-background">
        <table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-muted"><tr>{["School", "Item", "Fit", "Size", "Condition", "Status", "Confirmed", ""].map((heading) => <th key={heading} className="px-3 py-3 font-medium">{heading}</th>)}</tr></thead><tbody>{filtered.map((row) => <tr key={row.id} className="border-t border-border"><td className="px-3 py-3">{row.school}</td><td className="px-3 py-3">{row.item_type ? itemLabel(row.item_type) : "Needs review"}</td><td className="px-3 py-3">{genderLabel(row.gender)}</td><td className="px-3 py-3">{row.size_label ?? "—"}</td><td className="px-3 py-3">{row.condition ?? "—"}</td><td className="px-3 py-3"><Badge className={row.status === "available" ? "bg-emerald-100 text-emerald-900" : row.status === "reserved" ? "bg-amber-100 text-amber-900" : ""}>{statusLabel(row.status)}</Badge>{row.priority_hold_until && new Date(row.priority_hold_until) > new Date() && <span className="ml-1 text-xs text-violet-800">held</span>}</td><td className="px-3 py-3 text-xs text-muted-foreground">{row.confirmed_at ? new Date(row.confirmed_at).toLocaleDateString("en-SG") : "—"}</td><td className="px-3 py-3 text-right">{row.status === "available" && <Link href={`/staff/inventory/${row.id}`} className="text-sm font-medium text-primary hover:underline">Edit</Link>}{row.status === "pending_review" && <Link href={`/staff/review/${row.id}`} className="text-sm font-medium text-primary hover:underline">Review</Link>}</td></tr>)}</tbody></table>
        {!filtered.length && <p className="p-8 text-center text-sm text-muted-foreground">No inventory matches these filters.</p>}
      </div>
    </div>
  );
}
