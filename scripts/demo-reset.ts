// Restores the earlier P3 waitlist request used in the Day 4 fairness demo.
// Local-only by default: set ALLOW_REMOTE_DEMO_RESET=true deliberately for a demo project.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DEMO_USER_PASSWORD;

if (!url || !serviceKey || !password) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY or DEMO_USER_PASSWORD.");
}

const hostname = new URL(url).hostname;
const isLocal = hostname === "127.0.0.1" || hostname === "localhost";
if (!isLocal && process.env.ALLOW_REMOTE_DEMO_RESET !== "true") {
  throw new Error("Refusing to change a remote project. Set ALLOW_REMOTE_DEMO_RESET=true only for the intended demo project.");
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
const email = "general-demo@students.edu.sg";

const { data: users, error: usersError } = await admin.auth.admin.listUsers();
if (usersError) throw usersError;

let familyId = users.users.find((user) => user.email === email)?.id;
if (!familyId) {
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  familyId = data.user.id;
}

const { error: profileError } = await admin.from("profiles").update({
  display_name: "Lim Wei Jie",
  student_email: email,
  priority_tier: "P3",
  income_band: "mid",
  is_fas: false,
}).eq("id", familyId);
if (profileError) throw profileError;

const { data: school, error: schoolError } = await admin
  .from("schools")
  .select("id, name")
  .eq("level", "secondary")
  .order("name")
  .limit(1)
  .single();
if (schoolError) throw schoolError;

const { data: existingChild, error: childLookupError } = await admin
  .from("children")
  .select("id")
  .eq("family_id", familyId)
  .eq("nickname", "Kai")
  .maybeSingle();
if (childLookupError) throw childLookupError;

let childId = existingChild?.id;
if (!childId) {
  const { data, error } = await admin.from("children").insert({
    family_id: familyId,
    nickname: "Kai",
    school_id: school.id,
    level: "S1",
    gender: "boy",
    height_cm: 158,
  }).select("id").single();
  if (error) throw error;
  childId = data.id;
} else {
  const { error } = await admin.from("children").update({
    school_id: school.id,
    level: "S1",
    gender: "boy",
    height_cm: 158,
  }).eq("id", childId);
  if (error) throw error;
}

const { error: deleteError } = await admin.from("requests").delete().eq("child_id", childId);
if (deleteError) throw deleteError;

const needs = [{
  item_type: "pe_top",
  gender: "boy",
  school_id: school.id,
  size_rank: 5,
  qty: 1,
  size_up: false,
}];
const { data: request, error: requestError } = await admin.from("requests").insert({
  child_id: childId,
  needs,
  priority_tier: "P3",
  fulfilment: "collect",
  collection_code: "PD-GENERAL",
  status: "open",
  created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
}).select("id").single();
if (requestError) throw requestError;

console.log(`Demo reset complete: ${email}, ${school.name}, earlier P3 PE top waitlist ${request.id}.`);
