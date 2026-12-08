import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { House, ShoppingBag, ListChecks, CircleHelp, MessageCircle } from "lucide-react";
import { createSupabaseServer, getSessionProfile } from "@/lib/supabase/server";
import { NotificationBell, type FamilyNotification } from "@/components/notification-bell";
import { ChatSessionProvider } from "@/components/chat-session-provider";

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
  const supabase = await createSupabaseServer();
  const { data: notifications } = await supabase.from("notifications")
    .select("id, message, link, read, created_at").order("created_at", { ascending: false }).limit(20);

  return (
    <ChatSessionProvider>
      <div className="mx-auto flex min-h-dvh max-w-md flex-col bg-background">
        <a href="#family-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:outline-2 focus:outline-primary">Skip to content</a>
        <div className="flex justify-end px-4 pt-3"><NotificationBell initial={(notifications ?? []) as FamilyNotification[]} /></div>
        <main id="family-content" className="min-w-0 flex-1 px-4 pb-24 pt-2">{children}</main>
        <Link href="/help" aria-label="Ask for help" className="fixed bottom-20 right-4 z-20 flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><MessageCircle className="size-5" /></Link>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
          <ul className="mx-auto grid max-w-md grid-cols-4">
            {tabs.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-center text-xs text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary">
                  <Icon className="size-5" aria-hidden />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </ChatSessionProvider>
  );
}
