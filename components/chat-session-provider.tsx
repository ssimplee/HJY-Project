"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";

export type ChatMessage = { role: "user" | "assistant"; content: string; source?: string };

const welcome: ChatMessage = {
  role: "assistant",
  content: "Hi! I can check your own requests, wait estimates and pickups. I can't change the queue or priority.",
};

type ChatSession = {
  messages: ChatMessage[];
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  pending: boolean;
  setPending: Dispatch<SetStateAction<boolean>>;
};

const ChatSessionContext = createContext<ChatSession | null>(null);

export function ChatSessionProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ChatMessage[]>([welcome]);
  const [pending, setPending] = useState(false);

  return (
    <ChatSessionContext.Provider value={{ messages, setMessages, pending, setPending }}>
      {children}
    </ChatSessionContext.Provider>
  );
}

export function useChatSession(): ChatSession {
  const value = useContext(ChatSessionContext);
  if (!value) throw new Error("useChatSession must be used inside ChatSessionProvider");
  return value;
}
