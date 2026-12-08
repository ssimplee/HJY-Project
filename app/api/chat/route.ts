import { cleanMultiline } from "@/lib/sanitize";
import { GoogleGenAI, FunctionCallingConfigMode, type Content, type Part } from "@google/genai";
import { z } from "zod";
import { createSupabaseServer, getSessionProfile } from "@/lib/supabase/server";
import { CHAT_FUNCTIONS, runChatTool } from "@/lib/ai/chat-tools";
import { CHAT_SYSTEM_PROMPT, classifyQuestion, guardedReply } from "@/lib/ai/chat-prompt";

const bodySchema = z.object({ messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2000).transform((v) => cleanMultiline(v, 500)).pipe(z.string().min(1)) })).min(1).max(12) });
const fallback = "I couldn't check live status right now. Please see /faq or contact hub@passdown.demo (Mon–Sat, 10am–6pm).";

export async function POST(request: Request) {
  const session = await getSessionProfile();
  if (!session || session.profile.role !== "family") return Response.json({ error: "Sign in as a family." }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Send 1–12 short messages." }, { status: 400 });
  const latest = parsed.data.messages.at(-1)!;
  if (latest.role !== "user") return Response.json({ error: "The latest message must be from the user." }, { status: 400 });
  const route = classifyQuestion(latest.content);
  const blocked = guardedReply(route, latest.content);
  if (blocked) return Response.json({ reply: blocked, source: "safety" });
  if (!process.env.GEMINI_API_KEY) return Response.json({ reply: fallback, source: "fallback" });

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const history: Content[] = parsed.data.messages.slice(0, -1).map((message) => ({ role: message.role === "assistant" ? "model" : "user", parts: [{ text: message.content }] }));
    const chat = ai.chats.create({
      model: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
      history,
      config: {
        systemInstruction: CHAT_SYSTEM_PROMPT,
        tools: [{ functionDeclarations: [...CHAT_FUNCTIONS] }],
        // AUTO lets Gemini call a tool first, then write a normal reply after it receives the result.
        // ANY would force another function call on that second turn and leave us with no reply text.
        toolConfig: { functionCallingConfig: { mode: route === "status" ? FunctionCallingConfigMode.AUTO : FunctionCallingConfigMode.NONE } },
        temperature: 0.2,
      },
    });
    let response = await chat.sendMessage({ message: latest.content });
    for (let round = 0; response.functionCalls?.length && round < 4; round += 1) {
      const supabase = await createSupabaseServer();
      const parts: Part[] = await Promise.all(response.functionCalls.map(async (call) => ({
        functionResponse: { id: call.id, name: call.name, response: { output: await runChatTool(supabase, call.name ?? "", call.args ?? {}) } },
      })));
      response = await chat.sendMessage({ message: parts });
    }
    return Response.json({ reply: response.text?.trim() || fallback, source: "assistant" });
  } catch (error) {
    console.error("[chat] Gemini failed:", (error as Error).message);
    return Response.json({ reply: fallback, source: "fallback" });
  }
}
