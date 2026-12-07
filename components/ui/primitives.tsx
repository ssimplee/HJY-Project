import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "w-full min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-base",
        "focus-visible:outline-2 focus-visible:outline-primary aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("text-sm font-medium", className)} {...props} />;
}

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-xl border border-border bg-card p-5 shadow-sm", className)} {...props} />;
}

const badgeTones = {
  neutral: "bg-muted text-foreground",
  poc: "bg-amber-100 text-amber-900",
  priority: "bg-violet-100 text-violet-900",
  success: "bg-emerald-100 text-emerald-900",
} as const;

export function Badge({
  className, tone = "neutral", ...props
}: ComponentProps<"span"> & { tone?: keyof typeof badgeTones }) {
  return (
    <span
      className={cn("inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", badgeTones[tone], className)}
      {...props}
    />
  );
}

/** Amber badge for every mocked integration (NFR-07). */
export function PocBadge() {
  return <Badge tone="poc">Proof of concept</Badge>;
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p role="alert" className="text-sm text-destructive">{message}</p>;
}
