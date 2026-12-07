"use server";

import { redirect } from "next/navigation";
import { SUPABASE_NOT_CONFIGURED, createSupabaseServer, isSupabaseConfigured } from "@/lib/supabase/server";

export type StaffLoginState = { error?: string };

// Staff login (FR-05). Seeded account: staff@hub.demo / DEMO_USER_PASSWORD (npm run seed:users).
export async function signInStaff(_prev: StaffLoginState, form: FormData): Promise<StaffLoginState> {
  if (!isSupabaseConfigured()) return { error: SUPABASE_NOT_CONFIGURED };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const supabase = await createSupabaseServer();

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { error: "Wrong email or password." };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).single();
  if (profile?.role !== "staff" && profile?.role !== "admin") {
    await supabase.auth.signOut();
    return { error: "This account is not a hub staff account." };
  }
  redirect("/staff");
}
