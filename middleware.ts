import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const FAMILY_PREFIXES = ["/home", "/request", "/requests", "/help", "/verify"];

// Refreshes the Supabase session cookie and bounces signed-out users to the right login.
// Role checks (family vs staff) happen in the layouts, which can read the profile.
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();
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

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp)$).*)"],
};
