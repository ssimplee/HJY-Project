"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { createSupabaseServer, getStaffSession } from "@/lib/supabase/server";
import { checkPhoto } from "@/lib/review";
import { scanUniform } from "@/lib/ai/scan";
import type { School } from "@/lib/domain";
import { getBagSchoolId, setBagSchoolId } from "@/lib/staff-bag";

export type ScanState = { error?: string };

// FR-10/11: store the photos, ask Gemini to fill in the fields, create a pending item, go to review.
// If the AI is unavailable (no key, timeout, bad output) the item is still created with empty
// fields and staff fill them in by hand (NFR-04).
export async function scanDonation(_prev: ScanState, form: FormData): Promise<ScanState> {
  const session = await getStaffSession();
  if (!session) return { error: "Only hub staff can scan donations." };

  const garment = form.get("garment") as File | null;
  const labelRaw = form.get("label") as File | null;
  const label = labelRaw && labelRaw.size > 0 ? labelRaw : null;
  const photoError = checkPhoto(garment) ?? (label ? checkPhoto(label) : null);
  if (photoError || !garment) return { error: photoError ?? "Take or choose a photo." };

  const supabase = await createSupabaseServer();
  const { data: hub } = await supabase.from("hubs").select("id").limit(1).single();
  if (!hub) return { error: "No hub is set up. Run `npm run db:reset`." };

  // 1. Upload photos (private bucket, staff-only RLS).
  const files = label ? [garment, label] : [garment];
  const batch = randomUUID();
  const paths: string[] = [];
  for (const [i, file] of files.entries()) {
    const path = `${hub.id}/${batch}/${i + 1}.${file.type.split("/")[1] === "jpeg" ? "jpg" : file.type.split("/")[1]}`;
    const { error } = await supabase.storage.from("uniform-photos").upload(path, file, { contentType: file.type });
    if (error) return { error: `Could not save the photo (${error.message}).` };
    paths.push(path);
  }

  // 2. Ask the AI (optional: never blocks the scan).
  const { data: schools } = await supabase.from("schools").select("id, name, level, colour_notes");
  let ai: Awaited<ReturnType<typeof scanUniform>> | null = null;
  let aiError: string | null = null;
  if (!process.env.GEMINI_API_KEY) {
    aiError = "no-key";
  } else {
    try {
      const images = await Promise.all(files.map(async (f) => ({
        mimeType: f.type,
        base64: Buffer.from(await f.arrayBuffer()).toString("base64"),
      })));
      const bagId = await getBagSchoolId();
      const previousSchool = (schools ?? []).find((s) => s.id === bagId) ?? null;
      ai = await scanUniform({ images, schools: (schools ?? []) as School[], context: { previousSchool } });
    } catch (err) {
      aiError = "failed";
      console.error("[scan] AI failed:", (err as Error).message);
    }
  }

  // 3. Create the pending item.
  const r = ai?.result;
  const { data: item, error: insertError } = await supabase
    .from("uniform_items")
    .insert({
      hub_id: hub.id,
      photo_paths: paths,
      scanned_by: session.user.id,
      status: "pending_review",
      school_id: r?.school_id ?? null,
      item_type: r?.item_type ?? null,
      gender: r?.gender ?? null,
      size_label: r?.size_label ?? null,
      condition: r?.condition ?? null,
      defects: r?.defects ?? [],
      privacy_flags: r?.privacy_flags ?? [],
      ai_raw: ai ? { ...r, low_fields: ai.lowFields } : null,
      ai_confidence: ai?.overall ?? null,
    })
    .select("id")
    .single();
  if (insertError || !item) return { error: `Could not save the item (${insertError?.message}).` };

  redirect(`/staff/review/${item.id}${aiError ? `?ai=${aiError}` : ""}`);
}

/** Staff start a new donation bag: forget the previous school. */
export async function newBag(): Promise<void> {
  if (!(await getStaffSession())) return;
  await setBagSchoolId(null);
  redirect("/staff/scan");
}
