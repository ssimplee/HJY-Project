"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { createSupabaseBrowser } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export type FamilyNotification = { id: string; message: string; link: string | null; read: boolean; created_at: string };

export function NotificationBell({ initial }: { initial: FamilyNotification[] }) {
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState(false);
  const unread = items.filter((item) => !item.read).length;

  useEffect(() => {
    const supabase = createSupabaseBrowser();
    const channel = supabase.channel("family-notifications")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications" }, (event: { new: unknown }) => {
        const next = event.new as FamilyNotification;
        setItems((current) => current.some((item) => item.id === next.id) ? current : [next, ...current].slice(0, 20));
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, []);

  const markAllRead = async () => {
    const supabase = createSupabaseBrowser();
    const { error } = await supabase.from("notifications").update({ read: true }).eq("read", false);
    if (!error) setItems((current) => current.map((item) => ({ ...item, read: true })));
  };

  return (
    <div className="relative">
      <button type="button" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-expanded={open} onClick={() => setOpen((value) => !value)} className="relative flex size-11 items-center justify-center rounded-full border border-border bg-background hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">
        <Bell className="size-5" />{unread > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-primary px-1 text-center text-xs font-semibold text-primary-foreground">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && <div className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-background shadow-lg"><div className="flex items-center justify-between border-b border-border px-4 py-3"><p className="font-semibold">Notifications</p><Button type="button" size="sm" variant="ghost" onClick={markAllRead} disabled={!unread}><CheckCheck className="size-4" /> Mark read</Button></div><div className="max-h-80 overflow-y-auto">{items.length ? items.map((item) => <Link key={item.id} href={item.link ?? "/home"} onClick={() => setOpen(false)} className={`block border-b border-border px-4 py-3 text-sm last:border-0 hover:bg-muted ${item.read ? "text-muted-foreground" : "bg-primary/5"}`}><span className="block">{item.message}</span><span className="mt-1 block text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString("en-SG")}</span></Link>) : <p className="px-4 py-8 text-center text-sm text-muted-foreground">No notifications yet.</p>}</div></div>}
    </div>
  );
}
