// Reads the public Supabase settings. Pure: unit-tested in tests/unit/supabase-env.test.ts.
// Lets the app start (landing page, login screens) before Supabase is set up, instead of crashing.

export const SUPABASE_NOT_CONFIGURED =
  "Supabase isn't set up yet: run `npm run db:start` and copy the URL and keys into .env.local (see README).";

export function supabasePublicConfig(
  env: Record<string, string | undefined> = process.env,
): { url: string; anonKey: string } | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return url && anonKey ? { url, anonKey } : null;
}
