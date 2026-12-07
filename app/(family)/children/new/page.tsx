import { createSupabaseServer } from "@/lib/supabase/server";
import { ChildForm } from "./child-form";

export default async function NewChildPage() {
  const supabase = await createSupabaseServer();
  const { data: schools } = await supabase.from("schools").select("id, name, level").order("name");
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-semibold">Add a child</h1>
        <p className="text-sm text-muted-foreground">
          We use height to suggest sizes. No photos or full names needed.
        </p>
      </header>
      <ChildForm schools={schools ?? []} />
    </div>
  );
}
