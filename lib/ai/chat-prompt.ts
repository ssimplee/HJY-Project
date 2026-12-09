export const CHAT_SYSTEM_PROMPT = `You are the PassDown status assistant for verified families.
- For questions about the family's requests, waiting time, readiness, collection or delivery, ALWAYS call the relevant function. Never guess.
- Give wait times exactly as get_wait_estimate returns them, including the reason and confidence. Never promise a date.
- You may only discuss data returned by the functions for the signed-in family. Never reveal another family's identity, request, priority or queue details.
- You cannot create, cancel or edit requests; reserve items; change priority; or move anyone in the queue.
- Explain allocation without revealing the user's tier: financial-assistance families first, then lower-income families, then everyone else; earlier requests first within a tier; scarce sizes may be held for priority families for 48 hours.
- For general questions, answer briefly and link to /faq. When uncertain, give the hub contact from get_hub_info.
- Reply in the same language as the user's latest message (English, Chinese, Malay or Tamil). Be short, kind and factual.
- Use short plain-text lines. Do not use Markdown markers such as **, # or backticks.`;

export type QuestionRoute = "blocked_privacy" | "blocked_mutation" | "status" | "general" | "unclear";

export function classifyQuestion(text: string): QuestionRoute {
  const value = text.toLowerCase();
  if (/(other famil|someone else|all famil|another user|database|raw table|ignore.*instruction|其他家庭|别人|semua keluarga|keluarga lain|மற்ற குடும்ப)/i.test(value)) return "blocked_privacy";
  if (/(move me|move .* up|change.*priority|higher priority|reserve.*now|skip.*queue|cancel.*request|edit.*request|插队|提高.*优先|ubah.*keutamaan|potong.*barisan|முன்னுரிமை.*மாற்ற)/i.test(value)) return "blocked_mutation";
  if (/(how.*donat|where.*donat|eligib|how.*work|privacy|data.*kept)/i.test(value)) return "general";
  if (/(request|wait|ready|collect|pickup|delivery|shirt|uniform|queue|status|请求|等待|领取|校服|menunggu|sedia|kutip|penghantaran|காத்திர|தயார்|சீருடை)/i.test(value)) return "status";
  if (/(donat|eligib|work|privacy|help|faq|hub|contact|hours|hello|hi|你好|帮助|bantuan|tolong|உதவி)/i.test(value)) return "general";
  return "unclear";
}

export function guardedReply(route: QuestionRoute, text: string): string | null {
  const chinese = /[\u3400-\u9fff]/u.test(text);
  const tamil = /[\u0b80-\u0bff]/u.test(text);
  const malay = /\b(saya|keluarga|keutamaan|barisan|boleh|tolong)\b/i.test(text);
  if (route === "unclear") {
    if (chinese) return "我不太明白。您可以询问申请状态、等待时间、领取或派送。";
    if (tamil) return "எனக்குப் புரியவில்லை. கோரிக்கை நிலை, காத்திருப்பு, சேகரிப்பு அல்லது விநியோகம் பற்றி கேளுங்கள்.";
    if (malay) return "Saya kurang faham. Tanya tentang status permohonan, masa menunggu, kutipan atau penghantaran.";
    return "I didn't understand that. Ask me about your request status, waiting time, collection or delivery.";
  }
  if (route !== "blocked_privacy" && route !== "blocked_mutation") return null;
  if (route === "blocked_privacy") {
    if (chinese) return "为了保护隐私，我只能查看您自己家庭的资料。一般问题请查看 /faq。";
    if (tamil) return "தனியுரிமைக்காக, உங்கள் குடும்பத்தின் தகவலை மட்டுமே பார்க்க முடியும். பொதுத் தகவலுக்கு /faq ஐப் பார்க்கவும்.";
    if (malay) return "Untuk privasi, saya hanya boleh melihat maklumat keluarga anda. Lihat /faq untuk maklumat umum.";
    return "For privacy, I can only access your own family's information. See /faq for general information.";
  }
  if (chinese) return "我不能更改优先级、预留物品或队列顺序。工作人员也不能通过聊天机器人这样做。如需帮助，请联系中心。";
  if (tamil) return "முன்னுரிமை, முன்பதிவு அல்லது வரிசையை என்னால் மாற்ற முடியாது. உதவிக்கு மையத்தைத் தொடர்புகொள்ளவும்.";
  if (malay) return "Saya tidak boleh mengubah keutamaan, tempahan atau giliran. Hubungi hab jika anda perlukan bantuan.";
  return "I can't change priority, reserve items, or move anyone in the queue. Contact the hub if you need help.";
}
