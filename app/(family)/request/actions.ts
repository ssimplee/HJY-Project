"use server";

import { cleanMultiline } from "@/lib/sanitize";
import { redirect } from "next/navigation";
import { z } from "zod";
import { GENDERS, ITEM_TYPES } from "@/lib/domain";
import { createRequest } from "@/lib/requests";

export type RequestState = { error?: string };

const needSchema = z.object({
  item_type: z.enum(ITEM_TYPES),
  gender: z.enum(GENDERS),
  school_id: z.string().uuid().nullable(),
  size_rank: z.number().int().min(0).max(20),
  qty: z.number().int().min(1).max(3),
  size_up: z.boolean(),
});

export async function submitRequest(_prev: RequestState, form: FormData): Promise<RequestState> {
  const childId = form.get("child_id")?.toString() ?? "";
  const fulfilment = form.get("fulfilment")?.toString();
  let rawNeeds: unknown;
  try {
    rawNeeds = JSON.parse(form.get("needs")?.toString() || "null");
  } catch {
    return { error: "Check the selected items and sizes." };
  }
  const parsed = z.array(needSchema).safeParse(rawNeeds);
  if (!z.string().uuid().safeParse(childId).success) return { error: "Choose a child." };
  if (!parsed.success) return { error: "Check the selected items and sizes." };
  if (fulfilment !== "collect" && fulfilment !== "deliver") return { error: "Choose collection or delivery." };

  const result = await createRequest({
    childId,
    needs: parsed.data,
    fulfilment,
    deliveryAddress: cleanMultiline(form.get("delivery_address"), 200),
  });
  if (!result.ok) return { error: result.error };
  redirect(`/requests/${result.requestId}?created=1`);
}
