import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { House, ShoppingBag, ListChecks, CircleHelp } from "lucide-react";
import { getSessionProfile } from "@/lib/supabase/server";

const tabs = [
  { href: "/home", label: "Home", icon: House },
  { href: "/request", label: "Request", icon: ShoppingBag },
  { href: "/requests", label: "My requests", icon: ListChecks },
  { href: "/help", label: "Help", icon: CircleHelp },
];

// Mobile-first family shell with bottom tabs (design-specs §8).
export default async function FamilyLayout({ children }: { children: ReactNode }) {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  if (session.profile.role !== "family") redirect("/staff");
  if (!session.profile.priority_tier) redirect("/verify");

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-background">
      <main className="flex-1 px-4 pb-24 pt-6">{children}</main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 border-t border-border bg-background">
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {tabs.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs text-muted-foreground hover:text-primary">
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
