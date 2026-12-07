"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, FormError, Input, Label } from "@/components/ui/primitives";
import { levelsFor } from "@/lib/children";
import { addChild, type ChildState } from "./actions";

const selectClass = "w-full min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-base";

export function ChildForm({ schools }: { schools: { id: string; name: string; level: string }[] }) {
  const [state, formAction, pending] = useActionState<ChildState, FormData>(addChild, {});
  const [schoolId, setSchoolId] = useState("");
  const school = schools.find((s) => s.id === schoolId);
  const e = state.errors ?? {};

  return (
    <Card>
      <form action={formAction} className="space-y-4">
        <div className="space-y-1">
          <Label htmlFor="nickname">Nickname</Label>
          <Input id="nickname" name="nickname" placeholder="e.g. Ah Boy" maxLength={30} />
          <FormError message={e.nickname} />
        </div>

        <div className="space-y-1">
          <Label htmlFor="school_id">School they are in (or going to next year)</Label>
          <select id="school_id" name="school_id" value={schoolId} onChange={(ev) => setSchoolId(ev.target.value)} className={selectClass}>
            <option value="">Choose…</option>
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <FormError message={e.school_id} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="level">Level</Label>
            <select id="level" name="level" key={schoolId} className={selectClass} disabled={!school}>
              <option value="">{school ? "Choose…" : "Pick school first"}</option>
              {school && levelsFor(school.level).map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <FormError message={e.level} />
          </div>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">Boy or girl</legend>
            <div className="flex gap-2">
              {(["boy", "girl"] as const).map((g) => (
                <label key={g} className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border has-checked:border-primary has-checked:bg-primary/10">
                  <input type="radio" name="gender" value={g} className="sr-only" />
                  {g === "boy" ? "Boy" : "Girl"}
                </label>
              ))}
            </div>
            <FormError message={e.gender} />
          </fieldset>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="height_cm">Height (cm)</Label>
            <Input id="height_cm" name="height_cm" inputMode="numeric" placeholder="e.g. 158" />
            <FormError message={e.height_cm} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="shoe_size">Shoe size (UK, optional)</Label>
            <Input id="shoe_size" name="shoe_size" inputMode="decimal" placeholder="e.g. 6" />
            <FormError message={e.shoe_size} />
          </div>
        </div>

        <FormError message={state.error} />
        <Button type="submit" className="w-full" disabled={pending}>{pending ? "Saving…" : "Save child"}</Button>
      </form>
    </Card>
  );
}
