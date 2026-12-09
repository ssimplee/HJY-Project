import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { Card, PocBadge } from "@/components/ui/primitives";
import { VerifyForm } from "./verify-form";
import { ArrowLeft } from "lucide-react";
import { signOut } from "@/app/login/actions";

export default async function VerifyPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  if (session.profile.role !== "family") redirect("/staff");
  if (session.profile.priority_tier) redirect("/home");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-4">
      {/* Signed in already, so "back" means switching account. */}
      <form action={signOut}>
        <button className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Not you? Sign out
        </button>
      </form>
      <Card className="w-full space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">Verify with Singpass</h1>
          <PocBadge />
        </div>
        <p className="text-sm text-muted-foreground">
          A parent verifies once so we can serve families who need it most first. With your consent,
          UniShare would receive:
        </p>
        <ul className="list-inside list-disc text-sm">
          <li>Your name</li>
          <li>Your children's records</li>
          <li>Household income band</li>
        </ul>
        <p className="text-xs text-muted-foreground">
          In the real version, financial assistance status is confirmed by your child's school.
          Nobody else ever sees your priority level.
        </p>
        <VerifyForm demo={process.env.DEMO_MODE === "true"} />
      </Card>
    </main>
  );
}
