// Creates the demo staff account. Run after `npx supabase db reset`:
//   npm run seed:users
// Students are created on the fly by the mock school sign-in, so only staff is seeded here.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DEMO_USER_PASSWORD;
if (!url || !serviceKey || !password) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or DEMO_USER_PASSWORD in .env.local");
  process.exit(1);
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const STAFF_EMAIL = "staff@hub.demo";

const { data: list, error: listError } = await admin.auth.admin.listUsers();
if (listError) throw listError;

let staffId = list.users.find((u) => u.email === STAFF_EMAIL)?.id;
if (!staffId) {
  const { data, error } = await admin.auth.admin.createUser({
    email: STAFF_EMAIL,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  staffId = data.user.id;
}

const { error: roleError } = await admin
  .from("profiles")
  .update({ role: "staff", display_name: "Demo Hub Staff" })
  .eq("id", staffId);
if (roleError) throw roleError;

console.log(`Staff account ready: ${STAFF_EMAIL} / (DEMO_USER_PASSWORD)`);
