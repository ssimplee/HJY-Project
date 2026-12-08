"use client";

import { startTransition, useActionState, useState } from "react";
import { Camera, RefreshCw, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, FormError } from "@/components/ui/primitives";
import { PhotoPicker } from "../../scan/scan-form";
import { retakePhotos, type ScanState } from "../../scan/actions";

/** FR-14: the only way past a privacy flag is new photos that the AI checks again. */
export function RetakeForm({ itemId }: { itemId: string }) {
  const [garment, setGarment] = useState<File | null>(null);
  const [label, setLabel] = useState<File | null>(null);
  const [state, formAction, pending] = useActionState<ScanState, FormData>(retakePhotos.bind(null, itemId), {});

  function submit() {
    const fd = new FormData();
    if (garment) fd.set("garment", garment);
    if (label) fd.set("label", label);
    startTransition(() => formAction(fd));
  }

  return (
    <Card className="space-y-3 border-red-200">
      <h2 className="flex items-center gap-2 font-semibold"><RefreshCw className="size-4" aria-hidden /> Retake photos</h2>
      <p className="text-sm text-muted-foreground">
        Lay the item flat with no one in the picture and any name tag removed. The AI checks the new photos again;
        the old photos are deleted.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <PhotoPicker name="garment" label="Whole item" hint="No people in frame" icon={Camera} required file={garment} onPick={setGarment} />
        <PhotoPicker name="label" label="Size label" hint="Name tag removed" icon={Tag} file={label} onPick={setLabel} />
      </div>
      <FormError message={state.error} />
      <Button type="button" className="w-full" disabled={!garment || pending} onClick={submit}>
        {pending ? "AI is checking the new photos…" : "Upload and re-check"}
      </Button>
    </Card>
  );
}
