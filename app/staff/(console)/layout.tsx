import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LayoutDashboard, ScanLine, Boxes, PackageCheck, Handshake, Search } from "lucide-react";
import { getSessionProfile } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/login/actions";

const nav = [
  { href: "/staff", label: "Dashboard", icon: LayoutDashboard },
  { href: "/staff/scan", label: "Scan donations", icon: ScanLine },
  { href: "/staff/inventory", label: "Inventory", icon: Boxes },
  { href: "/staff/packing", label: "Packing", icon: PackageCheck },
  { href: "/staff/handover", label: "Handover", icon: Handshake },
  { href: "/staff/gaps", label: "Stock gaps", icon: Search },
];

// Tablet/laptop staff shell with sidebar (design-specs §8). Non-staff are sent away.
export default async function StaffLayout({ children }: { children: ReactNode }) {
  const session = await getSessionProfile();
  if (!session) redirect("/staff/login");
  if (session.profile.role !== "staff" && session.profile.role !== "admin") redirect("/home");

  return (
    <div className="flex min-h-dvh">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-background p-4 md:flex">
        <p className="mb-6 px-2 font-semibold text-primary">PassDown Hub</p>
        <nav aria-label="Staff" className="flex flex-1 flex-col gap-1">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm hover:bg-muted">
              <Icon className="size-4" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
        <form action={signOut}><Button variant="ghost" size="sm" className="w-full">Sign out</Button></form>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
