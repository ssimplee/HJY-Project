"use client";

import { useActionState } from "react";
import { Warehouse, Shirt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, FormError, Input, Label } from "@/components/ui/primitives";
import { signInStaff, type StaffLoginState } from "./actions";
import { BackLink } from "@/components/back-link";

export default function StaffLoginPage() {
  const [state, formAction, pending] = useActionState<StaffLoginState, FormData>(signInStaff, {});

  return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-10">
          <div className="flex items-center gap-2 text-primary">
              <Shirt className="size-6" aria-hidden />
              <span className="font-display text-xl font-semibold">PassDown</span>
          </div>
          <BackLink href="/">Back to home</BackLink>
          <Card className="w-full space-y-5 shadow-lg">
        <div className="flex items-center gap-2">
          <Warehouse className="size-6 text-primary" aria-hidden />
          <h1 className="text-lg font-semibold">Hub staff sign in</h1>
        </div>
        <form action={formAction} className="space-y-3">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="username" defaultValue="staff@hub.demo" required />
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
          <FormError message={state.error} />
          <Button type="submit" className="w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
        </form>
      </Card>
    </main>
  );
}
