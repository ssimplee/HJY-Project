import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Shirt } from "lucide-react";
import { getSessionProfile } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/login/actions";
import { StaffNav } from "@/components/staff-nav";

// Tablet/laptop staff shell with sidebar (design-specs §8). Non-staff are sent away.
export default async function StaffLayout({ children }: { children: ReactNode }) {
    const session = await getSessionProfile();
    if (!session) redirect("/staff/login");
    if (session.profile.role !== "staff" && session.profile.role !== "admin") redirect("/home");

    return (
        <div className="flex min-h-dvh min-w-0">
            <a href="#staff-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:outline-2 focus:outline-primary">Skip to content</a>
            <aside className="hidden w-60 shrink-0 flex-col bg-ink p-4 md:flex">
                <p className="mb-6 flex items-center gap-2 px-2 font-display text-lg font-semibold text-white">
                    <Shirt className="size-5 text-accent" aria-hidden /> PassDown Hub
                </p>
                <StaffNav variant="sidebar" />
                <form action={signOut}><Button variant="ghost" size="sm" className="w-full text-white/80 hover:bg-white/10">Sign out</Button></form>
            </aside>
            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-30 border-b border-border bg-card md:hidden">
                    <div className="flex min-h-14 items-center justify-between gap-3 px-4">
                        <p className="font-display font-semibold text-primary">PassDown Hub</p>
                        <form action={signOut}><Button variant="ghost" size="sm">Sign out</Button></form>
                    </div>
                    <StaffNav variant="mobile" />
                </header>
                <main id="staff-content" className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
            </div>
        </div>
    );
}