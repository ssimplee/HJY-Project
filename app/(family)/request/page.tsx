import Link from "next/link";
import { createSupabaseServer } from "@/lib/supabase/server";
import { RequestForm } from "./request-form";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
  const { child: selectedId } = await searchParams;
  const supabase = await createSupabaseServer();
  const { data: children } = await supabase.from("children")
    .select("id, nickname, school_id, level, gender, height_cm, shoe_size, schools(name)")
    .order("nickname");
  const selected = children?.find((child) => child.id === selectedId) ?? (children?.length === 1 ? children[0] : null);

  return (
    <div className="space-y-5">
      <header><h1 className="text-xl font-semibold">Request uniforms</h1><p className="text-sm text-muted-foreground">We reserve available items now and waitlist the rest.</p></header>
      {!children?.length ? (
        <Card className="space-y-3 text-sm"><p>Add a child before requesting uniforms.</p><Link href="/children/new" className={buttonVariants()}>Add a child</Link></Card>
      ) : !selected ? (
        <section className="space-y-2"><h2 className="font-medium">Who is this for?</h2>{children.map((child) => <Link key={child.id} href={`/request?child=${child.id}`} className="block"><Card className="hover:border-primary"><p className="font-medium">{child.nickname}</p><p className="text-sm text-muted-foreground">{(child.schools as unknown as { name: string } | null)?.name} · {child.level}</p></Card></Link>)}</section>
      ) : (
        <><Link href="/request" className="text-sm text-primary hover:underline">Choose another child</Link><RequestForm child={{ ...selected, gender: selected.gender as "boy" | "girl", school_name: (selected.schools as unknown as { name: string } | null)?.name ?? "School" }} /></>
      )}
    </div>
  );
}
