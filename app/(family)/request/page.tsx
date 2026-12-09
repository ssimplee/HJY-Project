import Link from "next/link";
import { UserPlus } from "lucide-react";
import { createSupabaseServer } from "@/lib/supabase/server";
import { RequestForm } from "./request-form";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";
import { EmptyState } from "@/components/empty-state";

type SchoolRef = { name: string } | null;

export default async function Page({ searchParams }: { searchParams: Promise<{ child?: string }> }) {
    const { child: selectedId } = await searchParams;
    const supabase = await createSupabaseServer();
    const { data: children } = await supabase.from("children")
        .select("id, nickname, school_id, level, gender, height_cm, shoe_size, schools(name)")
        .order("nickname");
    const selected = children?.find((child) => child.id === selectedId) ?? (children?.length === 1 ? children[0] : null);

    return (
        <div className="space-y-5">
            <header>
                <h1 className="font-display text-2xl font-semibold">Request uniforms</h1>
                <p className="text-sm text-muted-foreground">We reserve available items now and waitlist the rest.</p>
            </header>

            {!children?.length ? (
                <EmptyState icon={UserPlus} title="Add a child first" text="We need their school, level and height to find the right sizes.">
                    <Link href="/children/new" className={buttonVariants()}>Add a child</Link>
                </EmptyState>
            ) : !selected ? (
                <section className="space-y-2">
                    <h2 className="font-semibold">Who is this for?</h2>
                    {children.map((child) => (
                        <Link key={child.id} href={`/request?child=${child.id}`} className="block">
                            <Card className="transition-colors hover:border-primary">
                                <p className="font-medium">{child.nickname}</p>
                                <p className="text-sm text-muted-foreground">
                                    {(child.schools as unknown as SchoolRef)?.name} · {child.level}
                                </p>
                            </Card>
                        </Link>
                    ))}
                </section>
            ) : (
                <>
                    <Link href="/request" className="text-sm font-medium text-primary hover:underline">Choose another child</Link>
                    <RequestForm
                        child={{
                            ...selected,
                            gender: selected.gender as "boy" | "girl",
                            school_name: (selected.schools as unknown as SchoolRef)?.name ?? "School",
                        }}
                    />
                </>
            )}
        </div>
    );
}