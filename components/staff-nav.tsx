"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ScanLine, Boxes, PackageCheck, Handshake, Search } from "lucide-react";
import { cn } from "@/lib/utils";

const nav = [
    { href: "/staff", label: "Dashboard", icon: LayoutDashboard },
    { href: "/staff/scan", label: "Scan donations", icon: ScanLine },
    { href: "/staff/inventory", label: "Inventory", icon: Boxes },
    { href: "/staff/packing", label: "Packing", icon: PackageCheck },
    { href: "/staff/handover", label: "Handover", icon: Handshake },
    { href: "/staff/gaps", label: "Stock gaps", icon: Search },
];

export function StaffNav({ variant }: { variant: "sidebar" | "mobile" }) {
    const pathname = usePathname();
    // "/staff" must match exactly, otherwise Dashboard is always highlighted
    const isActive = (href: string) =>
        href === "/staff" ? pathname === "/staff" : pathname === href || pathname.startsWith(`${href}/`);

    if (variant === "sidebar") {
        return (
            <nav aria-label="Staff" className="flex flex-1 flex-col gap-1">
                {nav.map(({ href, label, icon: Icon }) => (
                    <Link
                        key={href}
                        href={href}
                        aria-current={isActive(href) ? "page" : undefined}
                        className={cn(
                            "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent",
                            isActive(href) ? "bg-white/15 font-semibold text-white" : "text-white/70 hover:bg-white/10 hover:text-white",
                        )}
                    >
                        <Icon className="size-4" aria-hidden />
                        {label}
                    </Link>
                ))}
            </nav>
        );
    }

    return (
        <nav aria-label="Staff mobile" className="overflow-x-auto">
            <ul className="flex w-max min-w-full px-2 pb-2">
                {nav.map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                        <Link
                            href={href}
                            aria-current={isActive(href) ? "page" : undefined}
                            className={cn(
                                "flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary",
                                isActive(href) ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted",
                            )}
                        >
                            <Icon className="size-4" aria-hidden />{label}
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}