import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { Card, PocBadge } from "@/components/ui/primitives";
import { VerifyForm } from "./verify-form";

export default async function VerifyPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/login");
  if (session.profile.role !== "family") redirect("/staff");
  if (session.profile.priority_tier) redirect("/home");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md items-center px-4">
      <Card className="w-full space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">Verify with Singpass</h1>
          <PocBadge />
        </div>
        <p className="text-sm text-muted-foreground">
          A parent verifies once so we can serve families who need it most first. With your consent,
          PassDown would receive:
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
