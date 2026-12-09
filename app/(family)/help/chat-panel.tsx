"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Bot, Send, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Input } from "@/components/ui/primitives";
import { useChatSession } from "@/components/chat-session-provider";

const suggestions = ["How long do I still need to wait?", "Is anything ready?", "When must I collect?", "Why haven't I got my items?"];

function MessageText({ content }: { content: string }) {
  const parts = content.split(/(\*\*[^*]+\*\*)/g);
  return <p className="whitespace-pre-wrap">{parts.map((part, index) => part.startsWith("**") && part.endsWith("**")
    ? <strong key={index}>{part.slice(2, -2)}</strong>
    : part)}</p>;
}

export function ChatPanel() {
  const { messages, setMessages, pending, setPending } = useChatSession();
  const [input, setInput] = useState("");

  const send = async (text: string) => {
    const value = text.trim();
    if (!value || pending) return;
    const next = [...messages, { role: "user" as const, content: value }];
    setMessages(next); setInput(""); setPending(true);
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: next.slice(-12).map(({ role, content }) => ({ role, content })) }) });
      const data = await response.json() as { reply?: string; error?: string; source?: string };
      setMessages((current) => [...current, { role: "assistant", content: data.reply ?? data.error ?? "I couldn't answer that. Please try again.", source: data.source }]);
    } catch {
      setMessages((current) => [...current, { role: "assistant", content: "I couldn't check live status. See /faq or contact hub@UniShare.demo.", source: "fallback" }]);
    } finally { setPending(false); }
  };
  const submit = (event: FormEvent) => { event.preventDefault(); void send(input); };

  return <div className="space-y-4"><div className="flex flex-wrap gap-2">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => void send(suggestion)} className="min-h-10 rounded-full border border-border bg-background px-3 text-left text-xs hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary">{suggestion}</button>)}</div><Card className="space-y-4 p-4"><div className="max-h-[55dvh] space-y-3 overflow-y-auto" aria-live="polite">{messages.map((message, index) => <div key={`${index}-${message.content}`} className={`flex gap-2 ${message.role === "user" ? "justify-end" : "justify-start"}`}>{message.role === "assistant" && <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Bot className="size-4" /></span>}<div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm leading-6 ${message.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"}`}><MessageText content={message.content} />{message.role === "assistant" && message.source === "assistant" && <p className="mt-1 text-[11px] opacity-70">Based on your signed-in request data</p>}{message.source === "fallback" && <Link href="/faq" className="mt-1 block underline">Open the FAQ</Link>}</div>{message.role === "user" && <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted"><UserRound className="size-4" /></span>}</div>)}{pending && <p className="text-sm text-muted-foreground">Checking your requests…</p>}</div><form onSubmit={submit} className="flex gap-2"><Input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask about your uniforms" maxLength={500} aria-label="Message" disabled={pending} /><Button aria-label="Send message" disabled={pending || !input.trim()}><Send className="size-4" /></Button></form></Card><p className="text-center text-xs text-muted-foreground">The assistant is read-only and may make mistakes. <Link href="/faq" className="underline">Read the FAQ</Link> or contact hub@UniShare.demo.</p></div>;
}
