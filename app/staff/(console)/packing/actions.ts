"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServer, getStaffSession } from "@/lib/supabase/server";

export async function markRequestReady(form: FormData): Promise<void> {
  if (!(await getStaffSession())) redirect("/staff/login");
  const requestId = form.get("request_id")?.toString() ?? "";
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc("mark_request_ready", { p_request: requestId });
  if (error) redirect(`/staff/packing?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/staff/packing");
  revalidatePath(`/requests/${requestId}`);
  redirect(`/staff/packing?ready=${data ?? 0}`);
}
