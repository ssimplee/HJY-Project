"use server";

import { redirect } from "next/navigation";
import {
  SUPABASE_NOT_CONFIGURED, createSupabaseAdmin, createSupabaseServer, isSupabaseConfigured,
} from "@/lib/supabase/server";
import { NOT_STUDENT_MESSAGE, isStudentEmail, isValidOtp, normaliseEmail } from "@/lib/mock/sso";

export type LoginState = { error?: string };

// Mock school SSO (FR-01, FR-02). In the real version this is MOE/iCON sign-in.
// Demo accounts share DEMO_USER_PASSWORD and are created on first sign-in.
export async function signInStudent(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!isSupabaseConfigured()) return { error: SUPABASE_NOT_CONFIGURED };
  const email = normaliseEmail(String(form.get("email") ?? ""));
  const otp = String(form.get("otp") ?? "");

  if (!isStudentEmail(email)) return { error: NOT_STUDENT_MESSAGE };
  if (!isValidOtp(otp)) return { error: "Enter the 6-digit code." };
  if (process.env.DEMO_MODE !== "true") return { error: "School sign-in is only available in demo mode." };

  const password = process.env.DEMO_USER_PASSWORD;
  if (!password) return { error: "Server is missing DEMO_USER_PASSWORD." };

  const supabase = await createSupabaseServer();
  let { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // First visit: create the demo student, then sign in.
    const { error: createError } = await createSupabaseAdmin().auth.admin.createUser({
      email, password, email_confirm: true,
    });
    if (createError) return { error: "Could not create the demo account. Is Supabase running?" };
    ({ error } = await supabase.auth.signInWithPassword({ email, password }));
    if (error) return { error: "Sign-in failed. Please try again." };
  }

  redirect("/home");
}

export async function signOut() {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect("/");
}
