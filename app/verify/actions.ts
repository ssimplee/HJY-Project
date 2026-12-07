"use server";

import { redirect } from "next/navigation";
import { createSupabaseAdmin, getSessionProfile } from "@/lib/supabase/server";
import { PERSONAS, isPersonaKey, priorityTierFor } from "@/lib/mock/personas";

export type VerifyState = { error?: string };

// Mock Singpass/Myinfo (FR-03, FR-04). The tier is computed on the server and written with
// the service role, because RLS deliberately stops families from editing their own profile.
export async function verifyWithSingpass(_prev: VerifyState, form: FormData): Promise<VerifyState> {
  const session = await getSessionProfile();
  if (!session) redirect("/login");

  const persona = form.get("persona");
  if (!isPersonaKey(persona)) return { error: "Choose a demo persona." };

  const { name, incomeBand, isFas } = PERSONAS[persona].myinfo;
  const { error } = await createSupabaseAdmin()
    .from("profiles")
    .update({
      display_name: name,
      income_band: incomeBand,
      is_fas: isFas,
      priority_tier: priorityTierFor({ incomeBand, isFas }),
    })
    .eq("id", session.user.id);
  if (error) return { error: "Could not save your verification. Please try again." };

  redirect("/home");
}
