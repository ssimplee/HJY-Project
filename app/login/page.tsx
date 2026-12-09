"use client";

import { useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, FormError, Input, Label, PocBadge } from "@/components/ui/primitives";
import { DEMO_OTP_HINT, NOT_STUDENT_MESSAGE, isStudentEmail } from "@/lib/mock/sso";
import { signInStudent, type LoginState } from "./actions";
import { BackLink } from "@/components/back-link";
import { School, Shirt } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState<LoginState, FormData>(signInStudent, {});

  function continueToOtp(e: FormEvent) {
    e.preventDefault();
    if (!isStudentEmail(email)) return setEmailError(NOT_STUDENT_MESSAGE);
    setEmailError(null);
    setStep("otp");
  }

  return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-10">
          <div className="flex items-center gap-2 text-primary">
              <Shirt className="size-6" aria-hidden />
              <span className="font-display text-xl font-semibold">PassDown</span>
          </div>
          <BackLink href="/">Back to home</BackLink>
          <Card className="w-full space-y-5 shadow-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <School className="size-6 text-primary" aria-hidden />
            <h1 className="text-lg font-semibold">Sign in with your school account</h1>
          </div>
          <PocBadge />
        </div>

        {step === "email" ? (
          <form onSubmit={continueToOtp} className="space-y-3" noValidate>
            <Label htmlFor="email">Student email</Label>
            <Input
              id="email" type="email" autoComplete="email" placeholder="name@students.edu.sg"
              value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!emailError}
            />
            <FormError message={emailError} />
            <Button type="submit" className="w-full">Continue</Button>
          </form>
        ) : (
          <form action={formAction} className="space-y-3">
            <input type="hidden" name="email" value={email} />
            <p className="text-sm text-muted-foreground">
              We sent a 6-digit code to <span className="font-medium text-foreground">{email}</span>.
            </p>
            <Label htmlFor="otp">Code</Label>
            <Input id="otp" name="otp" inputMode="numeric" maxLength={6} autoComplete="one-time-code" required />
            <p className="text-xs text-muted-foreground">Demo: any 6 digits work, e.g. {DEMO_OTP_HINT}.</p>
            <FormError message={state.error} />
            <Button type="submit" className="w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => setStep("email")}>Use a different email</Button>
          </form>
        )}
      </Card>
    </main>
  );
}
