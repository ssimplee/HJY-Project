"use server";

import { redirect } from "next/navigation";
import { createSupabaseServer, getStaffSession } from "@/lib/supabase/server";
import { parseReview } from "@/lib/review";
import { setBagSchoolId } from "@/lib/staff-bag";

export type ReviewState = { errors?: Record<string, string>; error?: string };

// FR-13: staff confirm the (possibly corrected) fields; the item becomes available stock.
// Day 2 (C) will replace the plain status update with confirm_item(), which first serves the waitlist.
export async function confirmItem(id: string, _prev: ReviewState, form: FormData): Promise<ReviewState> {
  if (!(await getStaffSession())) return { error: "Only hub staff can confirm items." };
  const supabase = await createSupabaseServer();

  const [{ data: item }, { data: schools }] = await Promise.all([
    supabase.from("uniform_items").select("privacy_flags, status").eq("id", id).single(),
    supabase.from("schools").select("id"),
  ]);
  if (!item || item.status !== "pending_review") return { error: "This item was already reviewed." };

  const fields = Object.fromEntries(
    ["school", "item_type", "gender", "size_label", "condition", "defects", "privacy_ok"].map((k) => [k, form.get(k)?.toString()]),
  );
  const result = parseReview(fields, { privacyFlags: item.privacy_flags, schoolIds: (schools ?? []).map((s) => s.id) });
  if (!result.ok) return { errors: result.errors };

  const { error } = await supabase
    .from("uniform_items")
    .update({ ...result.update, status: "available", confirmed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending_review"); // never re-confirm an item someone else already handled
  if (error) return { error: `Could not confirm (${error.message}).` };
  if (result.update.school_id) await setBagSchoolId(result.update.school_id);

  redirect("/staff/scan?done=confirmed");
}

// FR-15: unwearable items (grade C, heavy stains, tears) go to textile recycling.
export async function rejectItem(id: string): Promise<void> {
  if (!(await getStaffSession())) return;
  const supabase = await createSupabaseServer();
  await supabase.from("uniform_items").update({ status: "rejected" }).eq("id", id).eq("status", "pending_review");
  redirect("/staff/scan?done=rejected");
}
