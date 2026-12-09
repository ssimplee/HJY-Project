import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServer, getSessionProfile } from "@/lib/supabase/server";
import { NotificationBell, type FamilyNotification } from "@/components/notification-bell";
import { ChatSessionProvider } from "@/components/chat-session-provider";
import { FamilyNav } from "@/components/family-nav";

// Mobile-first family shell with bottom tabs (design-specs §8).
export default async function FamilyLayout({ children }: { children: ReactNode }) {
    const session = await getSessionProfile();
    if (!session) redirect("/login");
    if (session.profile.role !== "family") redirect("/staff");
    if (!session.profile.priority_tier) redirect("/verify");
    const supabase = await createSupabaseServer();
    const { data: notifications } = await supabase.from("notifications")
        .select("id, message, link, read, created_at").order("created_at", { ascending: false }).limit(20);

    return (
        <ChatSessionProvider>
            <div className="min-h-dvh bg-muted">
                <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-background md:shadow-xl">
                    <a href="#family-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:outline-2 focus:outline-primary">Skip to content</a>
                    <div className="flex justify-end px-4 pt-3"><NotificationBell initial={(notifications ?? []) as FamilyNotification[]} /></div>
                    <main id="family-content" className="min-w-0 flex-1 px-4 pb-28 pt-2">{children}</main>
                    <FamilyNav />
                </div>
            </div>
        </ChatSessionProvider>
    );
}