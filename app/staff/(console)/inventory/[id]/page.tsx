import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Card } from "@/components/ui/primitives";
import { GENERAL_ITEM } from "@/lib/review";
import { EditForm } from "./edit-form";

export default async function EditStockItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createSupabaseServer();
  const [{ data: item }, { data: schools }] = await Promise.all([
    supabase.from("uniform_items")
      .select("id, status, school_id, item_type, gender, size_label, condition, defects, photo_paths")
      .eq("id", id).maybeSingle(),
    supabase.from("schools").select("id, name").order("name"),
  ]);
  if (!item) notFound();
  const { data: signed } = await supabase.storage.from("uniform-photos").createSignedUrls(item.photo_paths, 600);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Edit stock item</h1>
        <Link href="/staff/inventory" className="text-sm text-primary hover:underline">Back to inventory</Link>
      </header>
      <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
        <Card className="space-y-3">
          {(signed ?? []).map((s, i) => s.signedUrl && (
            <img key={s.path ?? i} src={s.signedUrl} alt={i === 0 ? "Whole item" : "Size label"} className="w-full rounded-lg object-contain" />
          ))}
        </Card>
        {item.status === "available" ? (
          <EditForm
            schools={schools ?? []}
            item={{
              id: item.id,
              school: item.school_id ?? GENERAL_ITEM,
              item_type: item.item_type ?? "shirt",
              gender: item.gender ?? "unisex",
              size_label: item.size_label ?? "",
              condition: item.condition === "A" ? "A" : "B",
              defects: (item.defects ?? []).join(", "),
            }}
          />
        ) : (
          <Card className="text-sm">
            Only items that are <strong>available</strong> can be edited. This one is {item.status.replaceAll("_", " ")}
            {item.status === "pending_review" && <> — <Link className="text-primary underline" href={`/staff/review/${item.id}`}>review it instead</Link></>}.
          </Card>
        )}
      </div>
    </div>
  );
}
