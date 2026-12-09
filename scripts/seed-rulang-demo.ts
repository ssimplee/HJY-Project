import { createClient } from "@supabase/supabase-js";
import { RULANG_DEMO_ACCOUNTS, seedRulangDemo } from "../lib/rulang-demo.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.DEMO_USER_PASSWORD;

if (!url || !serviceKey || !password) {
  throw new Error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and DEMO_USER_PASSWORD.");
}
if (process.env.DEMO_MODE !== "true") throw new Error("Set DEMO_MODE=true for the demo project.");

const isLocal = ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
if (!isLocal && process.env.ALLOW_REMOTE_DEMO_RESET !== "true") {
  throw new Error("Set ALLOW_REMOTE_DEMO_RESET=true only for the intended remote demo project.");
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
await seedRulangDemo(admin, password);
console.log(`Rulang demo ready. Family logins: ${RULANG_DEMO_ACCOUNTS.waiting.email}, ${RULANG_DEMO_ACCOUNTS.pickup.email}.`);
