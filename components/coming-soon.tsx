import { Card } from "@/components/ui/primitives";

/** Placeholder for screens scheduled later in docs/task.md. Delete once the real page lands. */
export function ComingSoon({ title, day }: { title: string; day: number }) {
  return (
    <Card className="space-y-1">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">Planned for Day {day} (see docs/task.md).</p>
    </Card>
  );
}
