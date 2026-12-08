"use client";

import { startTransition, useActionState, useMemo, useState, type ChangeEvent } from "react";
import { Camera, Tag, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, FormError } from "@/components/ui/primitives";
import { scanDonation, type ScanState } from "./actions";

const MAX_SIDE = 1280;

/** Shrinks a photo to <= 1280px (JPEG) in the browser: faster upload and cheaper AI call. */
export async function resizePhoto(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("resize failed"))), "image/jpeg", 0.85));
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

export function PhotoPicker({ name, label, hint, icon: Icon, required, file, onPick }: {
  name: string; label: string; hint: string; icon: typeof Camera; required?: boolean;
  file: File | null; onPick: (f: File | null) => void;
}) {
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  return (
    <label className="flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/50 p-4 text-center hover:border-primary">
      {preview ? (
        <img src={preview} alt={`${label} preview`} className="max-h-40 rounded-lg object-contain" />
      ) : (
        <Icon className="size-8 text-muted-foreground" aria-hidden />
      )}
      <span className="font-medium">{label}{required ? "" : " (optional)"}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
      <input
        type="file" name={name} accept="image/jpeg,image/png,image/webp" capture="environment" className="sr-only"
        onChange={async (e: ChangeEvent<HTMLInputElement>) => {
          const picked = e.target.files?.[0];
          onPick(picked ? await resizePhoto(picked).catch(() => picked) : null);
        }}
      />
    </label>
  );
}

export function ScanForm({ aiEnabled }: { aiEnabled: boolean }) {
  const [garment, setGarment] = useState<File | null>(null);
  const [label, setLabel] = useState<File | null>(null);
  const [state, formAction, pending] = useActionState<ScanState, FormData>(scanDonation, {});

  // Submit the resized files, not the originals in the inputs.
  function submit() {
    const fd = new FormData();
    if (garment) fd.set("garment", garment);
    if (label) fd.set("label", label);
    startTransition(() => formAction(fd));
  }

  return (
    <Card className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <PhotoPicker name="garment" label="Whole item" hint="Lay it flat, crest/embroidery visible" icon={Camera} required file={garment} onPick={setGarment} />
        <PhotoPicker name="label" label="Size label" hint="Close-up of the size tag" icon={Tag} file={label} onPick={setLabel} />
      </div>
      <p className="text-xs text-muted-foreground">
        Cover or remove name tags before taking photos. Never photograph children.
      </p>
      <FormError message={state.error} />
      <Button type="button" className="w-full" size="lg" disabled={!garment || pending} onClick={submit}>
        <Sparkles className="size-4" aria-hidden />
        {pending ? (aiEnabled ? "AI is reading the item…" : "Saving…") : aiEnabled ? "Scan with AI" : "Save and fill in manually"}
      </Button>
      {!aiEnabled && (
        <p className="text-xs text-muted-foreground">AI is off (no GEMINI_API_KEY). You can still fill in the details by hand.</p>
      )}
    </Card>
  );
}
