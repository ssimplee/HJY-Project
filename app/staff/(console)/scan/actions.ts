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

  const scan = await uploadAndScan(supabase, hub.id, label ? [garment, label] : [garment]);
  if ("error" in scan) return { error: scan.error };
  const { paths, ai, aiError } = scan;

  // Create the pending item.
  const { data: item, error: insertError } = await supabase
    .from("uniform_items")
    .insert({
      hub_id: hub.id,
      photo_paths: paths,
      scanned_by: session.user.id,
      status: "pending_review",
      ...aiFields(ai),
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

type Supabase = Awaited<ReturnType<typeof createSupabaseServer>>;
type ScanOutcome = Awaited<ReturnType<typeof scanUniform>>;

/** Uploads photos to the private bucket, then asks the AI (optional: never blocks a first scan). */
async function uploadAndScan(supabase: Supabase, hubId: string, files: File[]):
  Promise<{ error: string } | { paths: string[]; ai: ScanOutcome | null; aiError: "no-key" | "failed" | null }> {
  const batch = randomUUID();
  const paths: string[] = [];
  for (const [i, file] of files.entries()) {
    const ext = file.type.split("/")[1] === "jpeg" ? "jpg" : file.type.split("/")[1];
    const path = `${hubId}/${batch}/${i + 1}.${ext}`;
    const { error } = await supabase.storage.from("uniform-photos").upload(path, file, { contentType: file.type });
    if (error) {
      if (paths.length) await supabase.storage.from("uniform-photos").remove(paths);
      return { error: `Could not save the photo (${error.message}).` };
    }
    paths.push(path);
  }

  if (!process.env.GEMINI_API_KEY) return { paths, ai: null, aiError: "no-key" };
  try {
    const { data: schools } = await supabase.from("schools").select("id, name, level, colour_notes");
    const images = await Promise.all(files.map(async (f) => ({
      mimeType: f.type,
      base64: Buffer.from(await f.arrayBuffer()).toString("base64"),
    })));
    const bagId = await getBagSchoolId();
    const previousSchool = (schools ?? []).find((s) => s.id === bagId) ?? null;
    const ai = await scanUniform({ images, schools: (schools ?? []) as School[], context: { previousSchool } });
    return { paths, ai, aiError: null };
  } catch (err) {
    console.error("[scan] AI failed:", (err as Error).message);
    return { paths, ai: null, aiError: "failed" };
  }
}

/** Item columns filled from the AI result (empty when the AI was unavailable). */
function aiFields(ai: ScanOutcome | null) {
  const r = ai?.result;
  return {
    school_id: r?.school_id ?? null,
    item_type: r?.item_type ?? null,
    gender: r?.gender ?? null,
    size_label: r?.size_label ?? null,
    condition: r?.condition ?? null,
    defects: r?.defects ?? [],
    privacy_flags: r?.privacy_flags ?? [],
    ai_raw: ai ? { ...r, low_fields: ai.lowFields } : null,
    ai_confidence: ai?.overall ?? null,
  };
}

/**
 * FR-14: a flagged photo (person / name tag) can only be cleared by NEW photos that the AI checks again.
 * The old photos are deleted so no picture of a child or a child's name is kept.
 * (The database also refuses to clear flags without new photos: migration *_privacy_guard.sql.)
 */
export async function retakePhotos(id: string, _prev: ScanState, form: FormData): Promise<ScanState> {
  if (!(await getStaffSession())) return { error: "Only hub staff can retake photos." };
  if (!process.env.GEMINI_API_KEY) return { error: "The AI is needed to re-check privacy. Reject this item instead." };

  const garment = form.get("garment") as File | null;
  const labelRaw = form.get("label") as File | null;
  const label = labelRaw && labelRaw.size > 0 ? labelRaw : null;
  const photoError = checkPhoto(garment) ?? (label ? checkPhoto(label) : null);
  if (photoError || !garment) return { error: photoError ?? "Take or choose a photo." };

  const supabase = await createSupabaseServer();
  const { data: item } = await supabase.from("uniform_items").select("hub_id, status, photo_paths").eq("id", id).single();
  if (!item || item.status !== "pending_review") return { error: "This item was already reviewed." };

  const scan = await uploadAndScan(supabase, item.hub_id, label ? [garment, label] : [garment]);
  if ("error" in scan) return { error: scan.error };
  if (!scan.ai) {
    await supabase.storage.from("uniform-photos").remove(scan.paths);
    return { error: "The AI couldn't check the new photos right now. Try again in a moment." };
  }

  const { error } = await supabase.from("uniform_items")
    .update({ photo_paths: scan.paths, ...aiFields(scan.ai) })
    .eq("id", id).eq("status", "pending_review");
  if (error) {
    await supabase.storage.from("uniform-photos").remove(scan.paths);
    return { error: `Could not save the new photos (${error.message}).` };
  }
  await supabase.storage.from("uniform-photos").remove(item.photo_paths);
  redirect(`/staff/review/${id}?retaken=1`);
}
