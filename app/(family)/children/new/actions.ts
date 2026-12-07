"use server";

import { redirect } from "next/navigation";
import { createSupabaseServer, getSessionProfile } from "@/lib/supabase/server";
import { parseChild } from "@/lib/children";

export type ChildState = { errors?: Record<string, string>; error?: string };

// FR-30: families add their own children (RLS: family_id must be the signed-in user).
export async function addChild(_prev: ChildState, form: FormData): Promise<ChildState> {
  const session = await getSessionProfile();
  if (!session) redirect("/login");

  const supabase = await createSupabaseServer();
  const { data: schools } = await supabase.from("schools").select("id, level");
  const fields = Object.fromEntries(
    ["nickname", "school_id", "level", "gender", "height_cm", "shoe_size"].map((k) => [k, form.get(k)?.toString()]),
  );
  const result = parseChild(fields, schools ?? []);
  if (!result.ok) return { errors: result.errors };

  const { error } = await supabase.from("children").insert({ ...result.child, family_id: session.user.id });
  if (error) return { error: "Could not save. Please try again." };
  redirect("/home?added=1");
}
