import { notFound } from "next/navigation";
import Link from "next/link";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Card } from "@/components/ui/primitives";
import { GENERAL_ITEM } from "@/lib/review";
import { ReviewForm, type ReviewItem } from "./review-form";
import { RetakeForm } from "./retake-form";
import { ItemPhotos } from "@/components/item-photos";
import { getBagSchoolId } from "@/lib/staff-bag";

const AI_NOTICE: Record<string, string> = {
  "no-key": "AI is off (no GEMINI_API_KEY). Fill in the details by hand.",
  failed: "AI unavailable right now. Fill in the details by hand.",
};

export default async function ReviewPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ai?: string; retaken?: string }>;
}) {
  const [{ id }, { ai, retaken }] = await Promise.all([params, searchParams]);
  const supabase = await createSupabaseServer();

  const [{ data: item }, { data: schools }] = await Promise.all([
    supabase.from("uniform_items")
      .select("id, status, school_id, item_type, gender, size_label, condition, defects, privacy_flags, photo_paths, ai_raw, ai_confidence")
      .eq("id", id).single(),
    supabase.from("schools").select("id, name").order("name"),
  ]);
  if (!item) notFound();
  const bagSchoolId = await getBagSchoolId();

  const { data: signed } = await supabase.storage.from("uniform-photos").createSignedUrls(item.photo_paths, 600);
  const raw = (item.ai_raw ?? {}) as Record<string, unknown>;
  const conf = (k: string) => (typeof raw[k] === "number" ? (raw[k] as number) : null);
  const fieldEvidence = raw.field_evidence && typeof raw.field_evidence === "object"
    ? raw.field_evidence as Record<string, unknown>
    : {};
  const evidenceText = (key: string) => typeof fieldEvidence[key] === "string" ? fieldEvidence[key] as string : "";

  const reviewItem: ReviewItem = {
    id: item.id,
    school: item.school_id ?? (raw.is_general_item ? GENERAL_ITEM : ""),
    item_type: item.item_type ?? "",
    gender: item.gender ?? "",
    size_label: item.size_label ?? "",
    condition: item.condition ?? "",
    defects: (item.defects ?? []).join(", "),
    privacyFlags: item.privacy_flags ?? [],
    confidence: {
      school: conf("school_confidence"),
      item_type: conf("item_type_confidence"),
      gender: conf("gender_confidence"),
      size_label: conf("size_confidence"),
      condition: conf("condition_confidence"),
      privacy: conf("privacy_confidence"),
    },
    notes: typeof raw.notes === "string" ? raw.notes : "",
    evidence: typeof raw.school_evidence === "string" ? raw.school_evidence : null,
    candidates: Array.isArray(raw.school_candidates) ? (raw.school_candidates as string[]) : [],
    fieldEvidence: {
      school: evidenceText("school"), item_type: evidenceText("item_type"), size: evidenceText("size"),
      condition: evidenceText("condition"), privacy: evidenceText("privacy"),
    },
    visibleLabelText: typeof raw.visible_label_text === "string" ? raw.visible_label_text : null,
    reviewFlags: Array.isArray(raw.review_flags) ? raw.review_flags.filter((flag): flag is string => typeof flag === "string") : [],
    bagSchoolId,
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Review item</h1>
        <Link href="/staff/scan" className="text-sm text-primary hover:underline">Back to scanning</Link>
      </header>

      {retaken && (
        <p role="status" className={reviewItem.privacyFlags.length ? "rounded-lg bg-red-50 px-4 py-2 text-sm text-red-900" : "rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-900"}>
          {reviewItem.privacyFlags.length ? "The new photos still failed the privacy check. Retake again or reject the item." : "New photos passed the privacy check. Old photos were deleted."}
        </p>
      )}
      {ai && AI_NOTICE[ai] && (
        <p role="status" className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-900">{AI_NOTICE[ai]}</p>
      )}

      <div className="grid gap-6 md:grid-cols-[1fr_1.2fr]">
        <Card className="space-y-3">
          {/* Photos come from a private bucket via short-lived signed URLs. */}
          <ItemPhotos photos={signed ?? []} />
        </Card>

        {item.status === "pending_review" ? (
          <div className="space-y-4">
            {reviewItem.privacyFlags.length > 0 && <RetakeForm itemId={item.id} />}
            <ReviewForm item={reviewItem} schools={schools ?? []} />
          </div>
        ) : (
          <Card><p className="text-sm">This item has already been reviewed ({item.status}).</p></Card>
        )}
      </div>
    </div>
  );
}
