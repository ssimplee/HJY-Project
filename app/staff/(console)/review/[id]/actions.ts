"use server";

import { redirect } from "next/navigation";
import { createSupabaseServer, getStaffSession } from "@/lib/supabase/server";
import { parseReview } from "@/lib/review";
import { setBagSchoolId } from "@/lib/staff-bag";
import { sizeRankFromLabel } from "@/lib/sizes";

export type ReviewState = { errors?: Record<string, string>; error?: string };

// FR-13: staff confirm the (possibly corrected) fields. confirm_item() then serves the waitlist first
// (P1 > P2 > P3), holds scarce sizes for priority families, or makes the item available.
export async function confirmItem(id: string, _prev: ReviewState, form: FormData): Promise<ReviewState> {
  if (!(await getStaffSession())) return { error: "Only hub staff can confirm items." };
  const supabase = await createSupabaseServer();

  const [{ data: item }, { data: schools }] = await Promise.all([
    supabase.from("uniform_items").select("privacy_flags, status").eq("id", id).single(),
    supabase.from("schools").select("id"),
  ]);
  if (!item || item.status !== "pending_review") return { error: "This item was already reviewed." };

  const fields = Object.fromEntries(
    ["school", "item_type", "gender", "size_label", "condition", "defects"].map((k) => [k, form.get(k)?.toString()]),
  );
  const result = parseReview(fields, { privacyFlags: item.privacy_flags, schoolIds: (schools ?? []).map((s) => s.id) });
  if (!result.ok) return { errors: result.errors };

  const size_rank = sizeRankFromLabel(result.update.item_type, result.update.size_label);
  const { error } = await supabase
    .from("uniform_items")
    .update({ ...result.update, size_rank })
    .eq("id", id)
    .eq("status", "pending_review"); // never touch an item someone else already handled
  if (error) return { error: `Could not save (${error.message}).` };

  const { data: outcome, error: confirmError } = await supabase.rpc("confirm_item", { p_item: id });
  if (confirmError) return { error: `Could not confirm (${confirmError.message}).` };
  if (result.update.school_id) await setBagSchoolId(result.update.school_id);

  redirect(`/staff/scan?done=${outcome === "reserved" || outcome === "held" ? outcome : "confirmed"}`);
}

// FR-15: unwearable items (grade C, heavy stains, tears) go to textile recycling.
export async function rejectItem(id: string): Promise<void> {
  if (!(await getStaffSession())) return;
  const supabase = await createSupabaseServer();
  const { data: item } = await supabase.from("uniform_items")
    .update({ status: "rejected" }).eq("id", id).eq("status", "pending_review")
    .select("photo_paths, privacy_flags").maybeSingle();
  // Never keep a photo of a child or a child's name (FR-14).
  if (item && item.privacy_flags.length > 0) {
    await supabase.storage.from("uniform-photos").remove(item.photo_paths);
    await supabase.from("uniform_items").update({ photo_paths: [] }).eq("id", id);
  }
  redirect("/staff/scan?done=rejected");
}
