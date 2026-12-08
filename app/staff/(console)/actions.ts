"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseAdmin, getStaffSession } from "@/lib/supabase/server";

async function runMaintenance(operation: "release_holds" | "expire_reservations") {
  if (!(await getStaffSession())) redirect("/staff/login");
  if (process.env.DEMO_MODE !== "true") redirect("/staff?error=Demo+controls+are+disabled");
  const { data, error } = await createSupabaseAdmin().rpc(operation);
  if (error) redirect(`/staff?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/staff"); revalidatePath("/staff/inventory"); revalidatePath("/staff/packing");
  redirect(`/staff?done=${operation}&count=${data ?? 0}`);
}

export async function releaseHoldsNow() { await runMaintenance("release_holds"); }
export async function runExpiryNow() { await runMaintenance("expire_reservations"); }
