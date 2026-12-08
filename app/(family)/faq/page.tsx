import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Link from "next/link";
import { Card } from "@/components/ui/primitives";
import { BackLink } from "@/components/back-link";

const faqFile = readFile(join(process.cwd(), "content/faq.md"), "utf8");

export default async function FaqPage() {
  const markdown = await faqFile;
  const sections = markdown.split("\n## ").slice(1).map((section) => {
    const [title, ...body] = section.trim().split("\n");
    return { title, body: body.join(" ").trim() };
  });
  return <div className="space-y-5"><BackLink href="/help">Back to help</BackLink><header><h1 className="text-xl font-semibold">Frequently asked questions</h1><p className="text-sm text-muted-foreground">How eligibility, requesting, collection and privacy work.</p></header><div className="space-y-3">{sections.map((section) => <Card key={section.title} className="space-y-2 p-4"><h2 className="font-semibold">{section.title}</h2><p className="text-sm leading-6 text-muted-foreground">{section.body}</p></Card>)}</div><p className="text-sm">Still unsure? <Link href="/help" className="text-primary underline">Ask the status assistant</Link>.</p></div>;
}
