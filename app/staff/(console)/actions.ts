"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseAdmin, getStaffSession } from "@/lib/supabase/server";
import { seedRulangDemo } from "@/lib/rulang-demo";

async function requireDemoStaff() {
  if (!(await getStaffSession())) redirect("/staff/login");
  if (process.env.DEMO_MODE !== "true") redirect("/staff?error=Demo+controls+are+disabled");
}

async function runMaintenance(operation: "release_holds" | "expire_reservations") {
  await requireDemoStaff();
  const { data, error } = await createSupabaseAdmin().rpc(operation);
  if (error) redirect(`/staff?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/staff"); revalidatePath("/staff/inventory"); revalidatePath("/staff/packing");
  redirect(`/staff?done=${operation}&count=${data ?? 0}`);
}

export async function releaseHoldsNow() { await runMaintenance("release_holds"); }
export async function runExpiryNow() { await runMaintenance("expire_reservations"); }

export async function seedRulangDemoNow() {
  await requireDemoStaff();
  const password = process.env.DEMO_USER_PASSWORD;
  if (!password) redirect("/staff?error=Demo+account+password+is+missing");

  try {
    await seedRulangDemo(createSupabaseAdmin(), password);
  } catch (error) {
    console.error("Rulang demo seed failed", error);
    redirect("/staff?error=Could+not+seed+Rulang+demo+data.+Check+the+server+log.");
  }

  for (const path of ["/staff", "/staff/inventory", "/staff/packing", "/staff/handover", "/staff/gaps", "/catalogue", "/requests"]) {
    revalidatePath(path);
  }
  revalidatePath("/requests/[id]", "page");
  redirect("/staff?done=seed_rulang_demo");
}
