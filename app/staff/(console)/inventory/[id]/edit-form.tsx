"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, FormError, Input, Label } from "@/components/ui/primitives";
import { CONDITIONS, GENDERS, ITEM_TYPES } from "@/lib/domain";
import { GENERAL_ITEM } from "@/lib/review";
import { retireStockItem, updateStockItem, type EditState } from "./actions";

export interface EditableItem {
  id: string; school: string; item_type: string; gender: string; size_label: string; condition: string; defects: string;
}

const ITEM_LABELS: Record<string, string> = {
  shirt: "Shirt", blouse: "Blouse", shorts: "Shorts", pants: "Long pants", skirt: "Skirt", pinafore: "Pinafore",
  pe_top: "PE top", pe_bottom: "PE bottom", shoes: "Shoes", socks: "Socks",
};
const CONDITION_LABELS: Record<string, string> = { A: "A: like new", B: "B: worn but fine" }; // C = remove instead
const REMOVE_REASONS = ["Damaged or stained", "Lost / can't find it", "Wrongly accepted", "Other"];
const selectClass = "w-full min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-base";

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <FormError message={error} />
    </div>
  );
}

export function EditForm({ item, schools }: { item: EditableItem; schools: { id: string; name: string }[] }) {
  const [state, saveAction, saving] = useActionState<EditState, FormData>(updateStockItem.bind(null, item.id), {});
  const [removeState, removeAction, removing] = useActionState<EditState, FormData>(retireStockItem.bind(null, item.id), {});
  const e = state.errors ?? {};

  return (
    <div className="space-y-4">
      <Card>
        <form action={saveAction} className="space-y-3">
          <h2 className="font-semibold">Correct details</h2>
          <Field id="school" label="School" error={e.school}>
            <select id="school" name="school" defaultValue={item.school} className={selectClass}>
              {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              <option value={GENERAL_ITEM}>General item (no school, e.g. shoes)</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="item_type" label="Item" error={e.item_type}>
              <select id="item_type" name="item_type" defaultValue={item.item_type} className={selectClass}>
                {ITEM_TYPES.map((t) => <option key={t} value={t}>{ITEM_LABELS[t]}</option>)}
              </select>
            </Field>
            <Field id="gender" label="For" error={e.gender}>
              <select id="gender" name="gender" defaultValue={item.gender} className={selectClass}>
                {GENDERS.map((g) => <option key={g} value={g}>{g[0].toUpperCase() + g.slice(1)}</option>)}
              </select>
            </Field>
            <Field id="size_label" label="Size (as on label)" error={e.size_label}>
              <Input id="size_label" name="size_label" defaultValue={item.size_label} />
            </Field>
            <Field id="condition" label="Condition" error={e.condition}>
              <select id="condition" name="condition" defaultValue={item.condition} className={selectClass}>
                {CONDITIONS.filter((c) => c !== "C").map((c) => <option key={c} value={c}>{CONDITION_LABELS[c]}</option>)}
              </select>
            </Field>
          </div>
          <Field id="defects" label="Defects (comma-separated)" error={e.defects}>
            <Input id="defects" name="defects" defaultValue={item.defects} />
          </Field>
          <FormError message={state.error} />
          <Button type="submit" className="w-full" disabled={saving || removing}>{saving ? "Saving…" : "Save changes"}</Button>
          <p className="text-xs text-muted-foreground">If the corrected item fits a family on the waitlist, it is reserved for them straight away.</p>
        </form>
      </Card>

      <Card>
        <form action={removeAction} className="space-y-3">
          <h2 className="font-semibold">Remove from stock</h2>
          <Field id="reason" label="Reason" error={removeState.errors?.reason}>
            <select id="reason" name="reason" defaultValue="" className={selectClass}>
              <option value="">Choose…</option>
              {REMOVE_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Field>
          <FormError message={removeState.error} />
          <Button type="submit" variant="outline" className="w-full" disabled={saving || removing}>
            {removing ? "Removing…" : "Remove item"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
