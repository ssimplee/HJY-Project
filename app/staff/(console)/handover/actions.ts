"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServer, getStaffSession } from "@/lib/supabase/server";

const requestId = z.string().uuid();

async function run(operation: "collect_request" | "dispatch_request" | "deliver_request", form: FormData) {
  if (!(await getStaffSession())) redirect("/staff/login");
  const parsed = requestId.safeParse(form.get("request_id"));
  if (!parsed.success) redirect("/staff/handover?error=Invalid+request");
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc(operation, { p_request: parsed.data });
  if (error) redirect(`/staff/handover?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/staff/handover");
  revalidatePath("/staff");
  redirect(`/staff/handover?done=${operation}&count=${data ?? 0}`);
}

export async function collectRequest(form: FormData) { await run("collect_request", form); }
export async function dispatchRequest(form: FormData) { await run("dispatch_request", form); }
export async function deliverRequest(form: FormData) { await run("deliver_request", form); }
