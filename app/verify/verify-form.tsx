"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/primitives";
import { PERSONAS, type PersonaKey } from "@/lib/mock/personas";
import { verifyWithSingpass, type VerifyState } from "./actions";

export function VerifyForm({ demo }: { demo: boolean }) {
  const [state, formAction, pending] = useActionState<VerifyState, FormData>(verifyWithSingpass, {});

  return (
    <form action={formAction} className="space-y-4">
      {demo && (
        <fieldset className="space-y-2 rounded-lg border border-dashed border-border p-3">
          <legend className="px-1 text-xs font-medium text-muted-foreground">Demo persona</legend>
          {(Object.keys(PERSONAS) as PersonaKey[]).map((key, i) => (
            <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input type="radio" name="persona" value={key} defaultChecked={i === 0} className="size-4 accent-primary" />
              {PERSONAS[key].label}
            </label>
          ))}
        </fieldset>
      )}
      <FormError message={state.error} />
      <Button type="submit" className="w-full" disabled={pending || !demo}>
        {pending ? "Verifying…" : "I agree, share my info"}
      </Button>
    </form>
  );
}
