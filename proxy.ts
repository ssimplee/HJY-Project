import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabasePublicConfig } from "@/lib/supabase/env.ts";

const FAMILY_PREFIXES = ["/home", "/children", "/request", "/requests", "/catalogue", "/faq", "/help", "/verify"];

// Refreshes the Supabase session cookie and bounces signed-out users to the right login.
// Role checks (family vs staff) happen in the layouts, which can read the profile.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const sb = supabasePublicConfig();
  // Before Supabase is set up, treat everyone as signed out so public pages still work.
  const user = sb ? await getUser(sb, request, (r) => (response = r)) : null;
  const path = request.nextUrl.pathname;

  if (!user) {
    const isStaffArea = path.startsWith("/staff") && path !== "/staff/login";
    const isFamilyArea = FAMILY_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));
    if (isStaffArea || isFamilyArea) {
      return NextResponse.redirect(new URL(isStaffArea ? "/staff/login" : "/login", request.url));
    }
  }
  return response;
}

async function getUser(
  { url, anonKey }: { url: string; anonKey: string },
  request: NextRequest,
  setResponse: (r: NextResponse) => void,
) {
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        const response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        setResponse(response);
      },
    },
  });
  try {
    const { data: { user } } = await supabase.auth.getUser();
    return user;
  } catch {
    return null; // Supabase not reachable (e.g. not started): behave as signed out.
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp)$).*)"],
};
