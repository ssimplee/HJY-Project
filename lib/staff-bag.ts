import "server-only";
import { cookies } from "next/headers";

// "Current bag": the school of the last item staff confirmed. Donors usually hand in one school's
// uniforms together, so this helps the AI (and staff) with unmarked bottoms from the same bag.
const COOKIE = "pd_bag_school";
const TWO_HOURS = 60 * 60 * 2;

export async function getBagSchoolId(): Promise<string | null> {
  return (await cookies()).get(COOKIE)?.value ?? null;
}

export async function setBagSchoolId(id: string | null) {
  const store = await cookies();
  if (id) store.set(COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/staff", maxAge: TWO_HOURS });
  else store.delete({ name: COOKIE, path: "/staff" });
}
