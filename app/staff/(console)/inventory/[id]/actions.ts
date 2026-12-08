"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServer, getStaffSession } from "@/lib/supabase/server";
import { parseReview } from "@/lib/review";
import { sizeRankFromLabel } from "@/lib/sizes";
import { cleanLine } from "@/lib/sanitize";

export type EditState = { errors?: Record<string, string>; error?: string };

// Correct an available item after confirmation. update_stock_item() re-checks the waitlist,
// so a corrected size can be reserved straight away for a family who is waiting.
export async function updateStockItem(id: string, _prev: EditState, form: FormData): Promise<EditState> {
  if (!(await getStaffSession())) return { error: "Only hub staff can edit stock." };
  const supabase = await createSupabaseServer();
  const { data: schools } = await supabase.from("schools").select("id");

  const fields = Object.fromEntries(
    ["school", "item_type", "gender", "size_label", "condition", "defects"].map((k) => [k, form.get(k)?.toString()]),
  );
  // Privacy flags were already resolved when the item was first confirmed.
  const result = parseReview(fields, { privacyFlags: [], schoolIds: (schools ?? []).map((s) => s.id) });
  if (!result.ok) return { errors: result.errors };

  const u = result.update;
  const { data: outcome, error } = await supabase.rpc("update_stock_item", {
    p_item: id, p_school: u.school_id, p_item_type: u.item_type, p_gender: u.gender, p_size_label: u.size_label,
    p_size_rank: sizeRankFromLabel(u.item_type, u.size_label), p_condition: u.condition, p_defects: u.defects,
  });
  if (error) {
    return { error: error.code === "P0001" ? "This item was just reserved or removed, so it can't be edited." : `Could not save (${error.message}).` };
  }
  revalidatePath("/staff/inventory");
  redirect(`/staff/inventory?done=${outcome === "reserved" ? "edited-reserved" : "edited"}`);
}

export async function retireStockItem(id: string, _prev: EditState, form: FormData): Promise<EditState> {
  if (!(await getStaffSession())) return { error: "Only hub staff can remove stock." };
  const reason = cleanLine(form.get("reason"), 100);
  if (!reason) return { errors: { reason: "Choose or type a reason." } };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc("retire_stock_item", { p_item: id, p_reason: reason });
  if (error) {
    return { error: error.code === "P0001" ? "This item was just reserved or removed, so it can't be changed." : `Could not remove (${error.message}).` };
  }
  revalidatePath("/staff/inventory");
  redirect("/staff/inventory?done=removed");
}
