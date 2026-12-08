import type { SupabaseClient } from "@supabase/supabase-js";

export const CHAT_FUNCTIONS = [
  { name: "get_my_requests", description: "Get the signed-in family's requests and item statuses.", parametersJsonSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_wait_estimate", description: "Get calculated wait estimates for one request belonging to the signed-in family.", parametersJsonSchema: { type: "object", properties: { request_id: { type: "string" } }, required: ["request_id"], additionalProperties: false } },
  { name: "get_my_pickups", description: "Get the signed-in family's ready collections and delivery progress.", parametersJsonSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_hub_info", description: "Get hub address, hours and contact details.", parametersJsonSchema: { type: "object", properties: {}, additionalProperties: false } },
] as const;

async function requestProgress(supabase: SupabaseClient, requestId: string) {
  const { data, error } = await supabase.rpc("request_item_progress", { p_request: requestId });
  return error ? { items: [], progress_error: true } : { items: data ?? [] };
}

export async function runChatTool(supabase: SupabaseClient, name: string, args: Record<string, unknown>) {
  if (name === "get_my_requests") {
    const { data, error } = await supabase.from("requests")
      .select("id, status, fulfilment, created_at, children(nickname)")
      .order("created_at", { ascending: false }).limit(20);
    if (error) return { error: "Could not load requests" };
    const requests = await Promise.all((data ?? []).map(async (request) => ({
      ...request,
      ...await requestProgress(supabase, request.id),
    })));
    return { requests };
  }
  if (name === "get_wait_estimate") {
    const requestId = typeof args.request_id === "string" ? args.request_id : "";
    const { data, error } = await supabase.rpc("wait_estimate", { p_request: requestId });
    return error ? { error: "Request not found or unavailable" } : { request_id: requestId, estimates: data };
  }
  if (name === "get_my_pickups") {
    const { data, error } = await supabase.from("requests")
      .select("id, fulfilment, collection_code, children(nickname)")
      .order("created_at", { ascending: false });
    if (error) return { error: "Could not load pickups" };
    const withProgress = await Promise.all((data ?? []).map(async (request) => ({
      ...request,
      ...await requestProgress(supabase, request.id),
    })));
    const pickups = withProgress.flatMap((request) => {
      const items = request.items.filter((item: { status: string }) => ["ready", "dispatched", "delivered"].includes(item.status));
      return items.length ? [{ ...request, items }] : [];
    });
    return { pickups };
  }
  if (name === "get_hub_info") {
    const { data, error } = await supabase.from("hubs").select("name, address, opening_hours, contact").limit(1).maybeSingle();
    return error ? { error: "Hub information unavailable" } : { hub: data };
  }
  return { error: "Unknown read-only function" };
}
