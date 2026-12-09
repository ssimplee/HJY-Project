import type { ComponentType, ReactNode } from "react";

export function EmptyState({
    icon: Icon, title, text, children,
}: { icon: ComponentType<{ className?: string }>; title: string; text?: string; children?: ReactNode }) {
    return (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-6 py-8 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
                <Icon className="size-7" aria-hidden />
            </span>
            <div className="space-y-1">
                <p className="font-semibold">{title}</p>
                {text && <p className="text-sm text-muted-foreground">{text}</p>}
            </div>
            {children}
        </div>
    );
}