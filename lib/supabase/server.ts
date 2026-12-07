import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_NOT_CONFIGURED, supabasePublicConfig } from "./env.ts";

export { SUPABASE_NOT_CONFIGURED };
export const isSupabaseConfigured = () => supabasePublicConfig() !== null;

function config() {
  const c = supabasePublicConfig();
  if (!c) throw new Error(SUPABASE_NOT_CONFIGURED);
  return c;
}

/** Acts as the signed-in user (RLS applies). Use in server components and actions. */
export async function createSupabaseServer() {
  const cookieStore = await cookies(); // first: marks the page as per-request (never prerendered)
  const { url, anonKey } = config();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a server component: proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** Bypasses RLS. Only for trusted server code (mock SSO/Singpass, seeding). Never import in client code. */
export function createSupabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(config().url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Current user + profile, or null when signed out (or Supabase isn't set up yet). */
export async function getSessionProfile() {
  await cookies(); // per-request even when Supabase isn't configured, so redirects aren't baked in at build
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, display_name, student_email, priority_tier")
    .eq("id", user.id)
    .single();
  return profile ? { user, profile } : null;
}

/** For staff-only server actions: returns the staff session or null (caller decides how to fail). */
export async function getStaffSession() {
  const session = await getSessionProfile();
  return session && (session.profile.role === "staff" || session.profile.role === "admin") ? session : null;
}
