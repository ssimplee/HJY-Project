import { Card } from "@/components/ui/primitives";

const counters = ["Items received", "Items given out", "Families served", "Priority families served"];

// Staff home. The impact strip (FR-50) and today's work list are wired up on Day 4.
export default function StaffDashboard() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {counters.map((label) => (
          <Card key={label}>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="text-3xl font-semibold">—</p>
          </Card>
        ))}
      </section>
      <Card>
        <h2 className="font-semibold">Today</h2>
        <p className="text-sm text-muted-foreground">Scanning, packing and handover lists arrive on Days 2–4 (docs/task.md).</p>
      </Card>
    </div>
  );
}
