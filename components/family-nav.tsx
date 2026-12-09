"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, ShoppingBag, ListChecks, CircleHelp, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
    { href: "/home", label: "Home", icon: House },
    { href: "/request", label: "Request", icon: ShoppingBag },
    { href: "/requests", label: "My requests", icon: ListChecks },
    { href: "/help", label: "Help", icon: CircleHelp },
];

export function FamilyNav() {
    const pathname = usePathname();
    const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
    const onHelp = isActive("/help");

    return (
        <>
            {!onHelp && (
                <Link
                    href="/help"
                    aria-label="Ask for help"
                    className="fixed bottom-20 right-4 z-20 flex size-12 items-center justify-center rounded-full bg-accent text-ink shadow-lg transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                    <MessageCircle className="size-5" />
                </Link>
            )}
            <nav
                aria-label="Main"
                className="fixed bottom-0 left-1/2 z-10 w-full max-w-md -translate-x-1/2 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
            >
                <ul className="grid grid-cols-4">
                    {tabs.map(({ href, label, icon: Icon }) => {
                        const active = isActive(href);
                        return (
                            <li key={href}>
                                <Link
                                    href={href}
                                    aria-current={active ? "page" : undefined}
                                    className={cn(
                                        "flex min-h-16 flex-col items-center justify-center gap-1 text-center text-xs transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                                        active ? "font-semibold text-primary" : "text-muted-foreground hover:text-primary",
                                    )}
                                >
                                    <span className={cn("rounded-full px-4 py-1 transition-colors", active && "bg-primary/10")}>
                                        <Icon className="size-5" aria-hidden />
                                    </span>
                                    {label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>
        </>
    );
}