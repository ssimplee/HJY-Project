"use client";

import { useActionState, useState, type ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, FormError, Input, Label } from "@/components/ui/primitives";
import { CONDITIONS, GENDERS, ITEM_TYPES } from "@/lib/domain";
import { LOW_CONFIDENCE } from "@/lib/ai/scan-prompt";
import { GENERAL_ITEM } from "@/lib/review";
import { cn } from "@/lib/utils";
import { confirmItem, rejectItem, type ReviewState } from "./actions";

export interface ReviewItem {
  id: string;
  school: string;
  item_type: string;
  gender: string;
  size_label: string;
  condition: string;
  defects: string;
  privacyFlags: string[];
  confidence: {
    school: number | null; item_type: number | null; gender: number | null;
    size_label: number | null; condition: number | null; privacy: number | null;
  };
  notes: string;
  evidence: string | null;
  candidates: string[];
  fieldEvidence: { school: string; item_type: string; size: string; condition: string; privacy: string };
  visibleLabelText: string | null;
  reviewFlags: string[];
  bagSchoolId: string | null;
}

const EVIDENCE_LABELS: Record<string, string> = {
  text_or_crest: "AI read the school's embroidery / crest",
  colour_match: "AI guessed from colours (no marking): please check",
  bag_context: "AI assumed same school as the previous item in this bag: please check",
  none: "No school marking found: please choose",
};

const ITEM_LABELS: Record<string, string> = {
  shirt: "Shirt", blouse: "Blouse", shorts: "Shorts", pants: "Long pants", skirt: "Skirt", pinafore: "Pinafore",
  pe_top: "PE top", pe_bottom: "PE bottom", shoes: "Shoes", socks: "Socks",
};
const CONDITION_LABELS: Record<string, string> = { A: "A: like new", B: "B: worn but fine", C: "C: unwearable" };
const PRIVACY_LABELS: Record<string, string> = {
  name_tag: "A name tag or written name is visible. Remove it from the item.",
  person_in_photo: "A person appears in the photo. Retake it without anyone in frame.",
};

const selectClass = "w-full min-h-11 rounded-lg border border-border bg-background px-3 py-2 text-base";

/** Wraps a field; amber outline + "Check this" when the AI was unsure (FR-12). */
function Field({ id, label, confidence, error, children }: {
  id: string; label: string; confidence?: number | null; error?: string; children: ReactNode;
}) {
  const low = confidence != null && confidence < LOW_CONFIDENCE;
  return (
    <div className={cn("space-y-1 rounded-lg p-2", low && "bg-amber-50 ring-1 ring-amber-300")}>
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {confidence != null && (
          <span className={cn("text-xs", low ? "font-medium text-amber-800" : "text-muted-foreground")}>
            {low ? "Check this · " : "AI "}{Math.round(confidence * 100)}%
          </span>
        )}
      </div>
      {children}
      <FormError message={error} />
    </div>
  );
}

export function ReviewForm({ item, schools }: { item: ReviewItem; schools: { id: string; name: string }[] }) {
  const [state, formAction, pending] = useActionState<ReviewState, FormData>(confirmItem.bind(null, item.id), {});
  const e = state.errors ?? {};
  const [school, setSchool] = useState(item.school);
  const nameOf = (id: string) => schools.find((s) => s.id === id)?.name;
  // Quick picks: same bag first, then the AI's candidates.
  const picks = [...new Set([item.bagSchoolId, ...item.candidates].filter((id): id is string => !!id && !!nameOf(id)))];

  return (
    <Card>
      <form action={formAction} className="space-y-2">
        {item.privacyFlags.length > 0 && (
          <div className="space-y-2 rounded-lg bg-red-50 p-3 text-sm text-red-900" role="alert">
            <p className="flex items-center justify-between gap-2 font-medium"><span className="flex items-center gap-2"><ShieldAlert className="size-4" aria-hidden /> Privacy check</span>{item.confidence.privacy != null && <span className="text-xs">AI {Math.round(item.confidence.privacy * 100)}%</span>}</p>
            <ul className="list-inside list-disc">{item.privacyFlags.map((f) => <li key={f}>{PRIVACY_LABELS[f] ?? f}</li>)}</ul>
            {item.fieldEvidence.privacy && <p className="text-xs">Evidence: {item.fieldEvidence.privacy}</p>}
            <p className="font-medium">This item can&apos;t be confirmed until the photos are retaken and pass the AI check again (use &quot;Retake photos&quot;), or reject it.</p>
            <FormError message={e.privacy} />
          </div>
        )}

        <Field id="school" label="School" confidence={item.confidence.school} error={e.school}>
          {item.evidence && <p className="text-xs text-muted-foreground">{EVIDENCE_LABELS[item.evidence] ?? ""}</p>}
          {item.fieldEvidence.school && <p className="text-xs text-muted-foreground">Evidence: {item.fieldEvidence.school}</p>}
          <select id="school" name="school" value={school} onChange={(ev) => setSchool(ev.target.value)} className={selectClass}>
            <option value="">Choose…</option>
            {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            <option value={GENERAL_ITEM}>General item (no school, e.g. shoes)</option>
          </select>
          {picks.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {picks.map((id) => (
                <button key={id} type="button" onClick={() => setSchool(id)}
                  className={cn("min-h-9 rounded-full border px-3 text-xs", school === id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary")}>
                  {id === item.bagSchoolId ? "Same bag: " : ""}{nameOf(id)}
                </button>
              ))}
            </div>
          )}
        </Field>

        <div className="grid grid-cols-2 gap-2">
          <Field id="item_type" label="Item" confidence={item.confidence.item_type} error={e.item_type}>
            {item.fieldEvidence.item_type && <p className="text-xs text-muted-foreground">Evidence: {item.fieldEvidence.item_type}</p>}
            <select id="item_type" name="item_type" defaultValue={item.item_type} className={selectClass}>
              <option value="">Choose…</option>
              {ITEM_TYPES.map((t) => <option key={t} value={t}>{ITEM_LABELS[t]}</option>)}
            </select>
          </Field>
          <Field id="gender" label="For" confidence={item.confidence.gender} error={e.gender}>
            <select id="gender" name="gender" defaultValue={item.gender} className={selectClass}>
              <option value="">Choose…</option>
              {GENDERS.map((g) => <option key={g} value={g}>{g[0].toUpperCase() + g.slice(1)}</option>)}
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field id="size_label" label="Size (as on label)" confidence={item.confidence.size_label} error={e.size_label}>
            {item.fieldEvidence.size && <p className="text-xs text-muted-foreground">Evidence: {item.fieldEvidence.size}</p>}
            <Input id="size_label" name="size_label" defaultValue={item.size_label} placeholder="e.g. M, 30, 13" />
          </Field>
          <Field id="condition" label="Condition" confidence={item.confidence.condition} error={e.condition}>
            {item.fieldEvidence.condition && <p className="text-xs text-muted-foreground">Evidence: {item.fieldEvidence.condition}</p>}
            <select id="condition" name="condition" defaultValue={item.condition} className={selectClass}>
              <option value="">Choose…</option>
              {CONDITIONS.map((c) => <option key={c} value={c}>{CONDITION_LABELS[c]}</option>)}
            </select>
          </Field>
        </div>

        <Field id="defects" label="Defects (comma-separated)" error={e.defects}>
          <Input id="defects" name="defects" defaultValue={item.defects} placeholder="e.g. small stain on left cuff" />
        </Field>

        {(item.visibleLabelText || item.reviewFlags.length > 0) && (
          <details className="rounded-lg bg-muted px-3 py-2 text-xs">
            <summary className="cursor-pointer font-medium">AI scan evidence</summary>
            <div className="mt-2 space-y-1 text-muted-foreground">
              {item.visibleLabelText && <p><strong>Visible label text:</strong> {item.visibleLabelText}</p>}
              {item.reviewFlags.length > 0 && <p><strong>Check:</strong> {item.reviewFlags.map((flag) => flag.replaceAll("_", " ")).join(", ")}</p>}
            </div>
          </details>
        )}
        {item.notes && <p className="px-2 text-xs text-muted-foreground">AI note: {item.notes}</p>}
        <FormError message={state.error} />

        <div className="flex gap-2 pt-2">
          <Button type="submit" className="flex-1" disabled={pending || item.privacyFlags.length > 0}>{pending ? "Saving…" : "Confirm and add to stock"}</Button>
          <Button type="submit" variant="outline" formAction={rejectItem.bind(null, item.id)} disabled={pending}>Reject</Button>
        </div>
      </form>
    </Card>
  );
}
