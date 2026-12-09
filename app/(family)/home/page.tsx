import Link from "next/link";
import { Plus, Ruler } from "lucide-react";
import { createSupabaseServer, getSessionProfile } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui/primitives";
import { Button, buttonVariants } from "@/components/ui/button";
import { signOut } from "@/app/login/actions";
import { rankLabel, sizeRankForChild } from "@/lib/sizes";
import { genderLabel } from "@/lib/labels";
import { UserPlus } from "lucide-react";
import { EmptyState } from "@/components/empty-state";

export default async function FamilyHome({ searchParams }: { searchParams: Promise<{ added?: string }> }) {
  const { added } = await searchParams;
  const session = await getSessionProfile();
  const profile = session?.profile;
  const isPriority = profile?.priority_tier === "P1" || profile?.priority_tier === "P2";

  const supabase = await createSupabaseServer();
  const { data: children } = await supabase
    .from("children")
    .select("id, nickname, level, gender, height_cm, shoe_size, schools(name)")
    .order("nickname");

  return (
    <div className="space-y-5">
          <header className="flex items-start justify-between gap-3 rounded-2xl bg-ink p-5 text-white">
              <div className="space-y-3">
                  <div>
                      <p className="text-sm text-white/70">Welcome</p>
                      <h1 className="font-display text-2xl font-semibold">{profile?.display_name ?? "Family"}</h1>
                  </div>
                  {isPriority && <Badge tone="priority" className="bg-accent text-ink">You&apos;re on the priority queue</Badge>}
              </div>
              <form action={signOut}><Button variant="ghost" size="sm" className="text-white hover:bg-white/10">Sign out</Button></form>
          </header>

      {added && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Child added.</p>}

      <section className="space-y-3">
        <h2 className="font-semibold">Your children</h2>
        {children?.length ? children.map((c) => (
          <Card key={c.id} className="space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium">{c.nickname}</p>
                <p className="text-sm text-muted-foreground">
                  {(c.schools as unknown as { name: string } | null)?.name} · {c.level} · {genderLabel(c.gender)}
                </p>
              </div>
            </div>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Ruler className="size-3.5" aria-hidden />
              {c.height_cm} cm: about size {rankLabel("top", sizeRankForChild("shirt", c))}
              {c.shoe_size ? `, shoe ${c.shoe_size}` : ""}
            </p>
            <Link href={`/request?child=${c.id}`} className={buttonVariants({ size: "sm", className: "w-full" })}>
              Get uniforms for {c.nickname}
            </Link>
          </Card>
        )) : (
            <EmptyState icon={UserPlus} title="No children added yet" text="Add a child to start requesting uniforms." />
        )}
        <Link href="/children/new" className={buttonVariants({ variant: "outline", className: "w-full" })}>
          <Plus className="size-4" aria-hidden /> Add a child
        </Link>
        <Link href="/catalogue" className={buttonVariants({ variant: "outline", className: "w-full" })}>Browse available catalogue</Link>
      </section>
    </div>
  );
}
