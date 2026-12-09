import type { SupabaseClient } from "@supabase/supabase-js";

export const RULANG_DEMO_ACCOUNTS = {
  waiting: { id: "a9c00000-0000-4000-8000-000000000001", email: "rulang-waiting@students.edu.sg" },
  pickup: { id: "a9c00000-0000-4000-8000-000000000002", email: "rulang-pickup@students.edu.sg" },
};

export async function seedRulangDemo(admin: SupabaseClient, password: string) {
  for (const account of Object.values(RULANG_DEMO_ACCOUNTS)) {
    const { data, error } = await admin.auth.admin.getUserById(account.id);
    if (error && error.status !== 404) throw error;
    if (data.user) {
      if (data.user.email !== account.email) throw new Error(`Unexpected account for ${account.email}.`);
      continue;
    }

    const { error: createError } = await admin.auth.admin.createUser({
      ...account, password, email_confirm: true,
    });
    if (createError) {
      // A concurrent seed can create the same account between lookup and creation.
      const { data: existing } = await admin.auth.admin.getUserById(account.id);
      if (existing.user?.email !== account.email) throw createError;
    }
  }

  const { error } = await admin.rpc("seed_rulang_demo", {
    p_waiting_family: RULANG_DEMO_ACCOUNTS.waiting.id,
    p_pickup_family: RULANG_DEMO_ACCOUNTS.pickup.id,
  });
  if (error) throw error;
}
