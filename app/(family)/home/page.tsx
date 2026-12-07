import { getSessionProfile } from "@/lib/supabase/server";
import { Badge, Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/login/actions";

export default async function FamilyHome() {
  const session = await getSessionProfile();
  const profile = session?.profile;
  const isPriority = profile?.priority_tier === "P1" || profile?.priority_tier === "P2";

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Welcome</p>
          <h1 className="text-xl font-semibold">{profile?.display_name ?? "Family"}</h1>
        </div>
        <form action={signOut}><Button variant="ghost" size="sm">Sign out</Button></form>
      </header>

      {isPriority && <Badge tone="priority">You're on the priority queue</Badge>}

      <Card className="space-y-2">
        <h2 className="font-semibold">Your children</h2>
        <p className="text-sm text-muted-foreground">Add a child to start requesting uniforms. (Coming on Day 2.)</p>
      </Card>
    </div>
  );
}
