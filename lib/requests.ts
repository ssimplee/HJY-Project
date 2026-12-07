import "server-only";
import { createSupabaseAdmin, getSessionProfile } from "./supabase/server.ts";
import { validateNeeds, type Need } from "./presets.ts";

export type CreateRequestResult =
  | { ok: true; requestId: string; reserved: number }
  | { ok: false; error: string };

/**
 * Creates a uniform request for one of the signed-in family's children and allocates stock (FR-34, FR-40).
 * Families can't insert requests themselves (RLS): this runs on the server, snapshots the family's
 * priority tier, and calls allocate_request() with the service role. Used by the request form (Day 3).
 */
export async function createRequest(input: {
  childId: string;
  needs: Need[];
  fulfilment: "collect" | "deliver";
  deliveryAddress?: string;
}): Promise<CreateRequestResult> {
  const session = await getSessionProfile();
  if (!session || session.profile.role !== "family") return { ok: false, error: "Please sign in again." };
  if (!session.profile.priority_tier) return { ok: false, error: "Please verify with Singpass first." };

  const errors = validateNeeds(input.needs);
  if (errors.length) return { ok: false, error: errors.join(" ") };
  if (input.fulfilment === "deliver" && !input.deliveryAddress?.trim()) {
    return { ok: false, error: "Enter a delivery address." };
  }

  const admin = createSupabaseAdmin();
  // Ownership check: the child must belong to this family.
  const { data: child } = await admin.from("children").select("id, school_id")
    .eq("id", input.childId).eq("family_id", session.user.id).maybeSingle();
  if (!child) return { ok: false, error: "Child not found." };
  if (input.needs.some((n) => n.school_id !== null && n.school_id !== child.school_id)) {
    return { ok: false, error: "Items must be for your child's school (or general items)." };
  }

  const { data: request, error } = await admin.from("requests").insert({
    child_id: child.id,
    needs: input.needs,
    priority_tier: session.profile.priority_tier,
    fulfilment: input.fulfilment,
    delivery_address: input.fulfilment === "deliver" ? input.deliveryAddress!.trim() : null,
  }).select("id").single();
  if (error || !request) return { ok: false, error: "Could not save your request." };

  const { data: reserved, error: allocError } = await admin.rpc("allocate_request", { p_request: request.id });
  if (allocError) return { ok: false, error: "Request saved, but allocation failed. Staff will check it." };
  return { ok: true, requestId: request.id, reserved: reserved ?? 0 };
}
