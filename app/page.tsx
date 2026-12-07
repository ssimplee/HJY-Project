import Link from "next/link";
import { Shirt, ShieldCheck, HeartHandshake } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

const steps = [
  { icon: Shirt, title: "Donate", text: "Wash outgrown uniforms and drop them at the hub. Donations are anonymous." },
  { icon: ShieldCheck, title: "Verified students only", text: "Only MOE student accounts can get uniforms, so they don't end up with strangers." },
  { icon: HeartHandshake, title: "Fair sharing", text: "Families who need it most go first. Everything is free." },
];

export default function Landing() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-10 px-6 py-12">
      <header className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">PassDown</p>
        <h1 className="text-3xl font-bold sm:text-4xl">Free school uniforms, shared fairly.</h1>
        <p className="text-lg text-muted-foreground">
          Outgrown uniforms find the next student who needs them, in the right size, at no cost.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/login" className={buttonVariants({ size: "lg" })}>Sign in with school account</Link>
          <Link href="/staff/login" className={buttonVariants({ variant: "outline", size: "lg" })}>Hub staff</Link>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        {steps.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-xl bg-card p-5 shadow-sm">
            <Icon className="mb-3 size-6 text-primary" aria-hidden />
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>

      <footer className="mt-auto text-xs text-muted-foreground">
        Concept demo built for HackRift. Not affiliated with, or endorsed by, the schools shown.
      </footer>
    </main>
  );
}
