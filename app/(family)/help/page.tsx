import { ChatPanel } from "./chat-panel";

export default function Page() {
  return <div className="space-y-5"><header><h1 className="text-xl font-semibold">Help with my request</h1><p className="text-sm text-muted-foreground">Ask about your own waiting items, collection or delivery.</p></header><ChatPanel /></div>;
}
