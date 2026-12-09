import Link from "next/link";
import { ScanLine, ShieldCheck, HeartHandshake, Shirt, MessageCircle, ArrowRight, Check } from "lucide-react";

const stats = [
    { value: "$0", label: "cost to families, ever" },
    { value: "10", label: "uniform item types covered, from shirts to school shoes" },
    { value: "2", label: "priority tiers, so families who need it most go first" },
];

const steps = [
    { icon: Shirt, title: "Donate", text: "Wash outgrown uniforms and drop them at the hub. Donations are anonymous." },
    { icon: ScanLine, title: "AI scans it in", text: "Staff scan each item. AI fills in school, size and condition; staff confirm." },
    { icon: ShieldCheck, title: "Verified families request", text: "Sign in with a student account, then request a full set or specific items." },
    { icon: HeartHandshake, title: "Fair sharing", text: "Stock is reserved instantly. If it's out, you're waitlisted and priority families go first." },
];

export default function Landing() {
    return (
        <main className="min-h-dvh">
            {/* HERO */}
            <section className="bg-ink text-white">
                <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 md:grid-cols-2 md:py-24">
                    <div className="space-y-6">
                        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-accent">
                            <Shirt className="size-4" aria-hidden /> PassDown
                        </p>
                        <h1 className="font-display text-4xl font-semibold leading-tight sm:text-5xl">
                            Outgrown uniforms,<br />
                            <span className="text-accent">passed to the next student.</span>
                        </h1>
                        <p className="max-w-md text-lg text-white/80">
                            Free school uniforms, in the right size, shared fairly. AI does the slow sorting so hub staff
                            can focus on families.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <Link href="/login" className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 font-semibold text-ink transition hover:brightness-95">
                                Sign in with school account <ArrowRight className="size-4" aria-hidden />
                            </Link>
                            <Link href="/staff/login" className="rounded-lg border border-white/30 px-5 py-3 font-semibold text-white transition hover:bg-white/10">
                                Hub staff
                            </Link>
                        </div>
                    </div>

                    {/* Mock "AI scan" card: shows the AI feature at first glance */}
                    <div className="relative mx-auto w-full max-w-sm">
                        <div className="absolute -inset-3 -rotate-3 rounded-3xl bg-accent/30" aria-hidden />
                        <div className="relative space-y-4 rounded-2xl bg-white p-6 text-foreground shadow-xl">
                            <div className="flex items-center justify-between">
                                <span className="flex items-center gap-2 text-sm font-semibold text-primary">
                                    <ScanLine className="size-4" aria-hidden /> AI scan result
                                </span>
                                <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Donated anonymously</span>
                            </div>
                            <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-muted">
                                <Shirt className="size-16 text-primary/40" aria-hidden />
                            </div>
                            <dl className="grid grid-cols-3 gap-2 text-sm">
                                {[["Item", "Pinafore"], ["Size", "M"], ["Condition", "A · like new"]].map(([k, v]) => (
                                    <div key={k} className="rounded-lg bg-muted p-2">
                                        <dt className="text-xs text-muted-foreground">{k}</dt>
                                        <dd className="font-semibold">{v}</dd>
                                    </div>
                                ))}
                            </dl>
                            <p className="flex items-center gap-2 text-sm font-medium text-primary">
                                <Check className="size-4" aria-hidden /> Confirmed by staff, added to stock
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* IMPACT STRIP */}
            <section className="border-b border-border bg-muted">
                <div className="mx-auto grid max-w-6xl gap-6 px-6 py-10 sm:grid-cols-3">
                    {stats.map((s) => (
                        <div key={s.label}>
                            <p className="font-display text-4xl font-semibold text-primary">{s.value}</p>
                            <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* HOW IT WORKS */}
            <section className="mx-auto max-w-6xl px-6 py-16">
                <h2 className="font-display text-3xl font-semibold">How it works</h2>
                <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {steps.map(({ icon: Icon, title, text }, i) => (
                        <div key={title} className="rounded-2xl border border-border bg-card p-5">
                            <div className="mb-4 flex items-center justify-between">
                                <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">
                                    <Icon className="size-5" aria-hidden />
                                </span>
                                <span className="font-display text-2xl text-border">{i + 1}</span>
                            </div>
                            <h3 className="font-semibold">{title}</h3>
                            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* AI SECTION */}
            <section className="mx-auto max-w-6xl px-6 pb-16">
                <div className="grid gap-6 rounded-3xl bg-primary p-8 text-primary-foreground md:grid-cols-2 md:p-12">
                    <div>
                        <h2 className="font-display text-3xl font-semibold">AI where it actually helps</h2>
                        <p className="mt-3 text-white/85">
                            Two jobs, nothing for show. Both keep a human in control.
                        </p>
                    </div>
                    <ul className="space-y-4">
                        <li className="flex gap-3">
                            <ScanLine className="mt-1 size-5 shrink-0 text-accent" aria-hidden />
                            <span><b>Scan to stock.</b> Photos in, item details out. Staff confirm before anything is listed.</span>
                        </li>
                        <li className="flex gap-3">
                            <MessageCircle className="mt-1 size-5 shrink-0 text-accent" aria-hidden />
                            <span><b>Status chatbot.</b> Families ask "how long do I wait?" and get an answer about their own request.</span>
                        </li>
                    </ul>
                </div>
            </section>

            <footer className="border-t border-border px-6 py-6 text-center text-xs text-muted-foreground">
                Concept demo built for HackRift. Not affiliated with, or endorsed by, the schools shown.
            </footer>
        </main>
    );
}