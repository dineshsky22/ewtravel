"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Listing = { title: string; type: string; url: string; price: string | null; destination: string | null; days: number | null };
type Sos = { url: string; country: string | null; contacts: { label: string; number: string; sourceName: string; verifiedOn: string }[] };
type Message = { role: "user" | "assistant"; content: string; listings?: Listing[]; sos?: Sos | null };

export type ChatLabels = Record<"placeholder" | "send" | "thinking" | "error" | "sos" | "openSos" | "examples" | "you" | "assistant", string> & { prompts: string[] };

export function AssistantChat({ locale, labels }: { locale: string; labels: ChatLabels }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, busy]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const next = [...messages, { role: "user" as const, content: question }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/v1/assistant", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, messages: next.map(({ role, content }) => ({ role, content })) }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error?.message ?? labels.error);
      setMessages([...next, { role: "assistant", content: data.text, listings: data.listings, sos: data.sos }]);
      if (data.sos) router.push(data.sos.url);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : labels.error);
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-80 flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-slate-600">{labels.examples}</p>
            <div className="flex flex-wrap gap-2">
              {labels.prompts.map((p) => (
                <button key={p} type="button" onClick={() => send(p)} className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-sm text-sky-900 hover:bg-sky-100">{p}</button>
              ))}
            </div>
          </div>
        ) : null}
        {messages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "self-end max-w-[85%]" : "self-start max-w-[95%]"}>
            <span className="sr-only">{m.role === "user" ? labels.you : labels.assistant}: </span>
            <div className={m.role === "user" ? "rounded-2xl rounded-br-sm bg-sky-800 px-4 py-2 text-white" : "rounded-2xl rounded-bl-sm bg-slate-100 px-4 py-3 text-slate-900"}>
              {m.content.split("\n").map((line, j) => <p key={j} className={line ? "" : "h-2"}>{line}</p>)}
            </div>
            {m.sos ? (
              <div className="mt-2 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3">
                <strong className="text-red-800">{labels.sos}{m.sos.country ? `: ${m.sos.country}` : ""}</strong>
                {m.sos.contacts.map((c) => (
                  <a key={c.label + c.number} href={`tel:${c.number.replace(/[^\d+]/g, "")}`} className="flex justify-between rounded-md bg-red-600 px-3 py-2 font-bold text-white">
                    <span>{c.label}</span><span>{c.number}</span>
                  </a>
                ))}
                <Link href={m.sos.url} className="font-semibold text-red-800 underline">{labels.openSos}</Link>
              </div>
            ) : null}
            {m.listings?.length ? (
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {m.listings.map((l) => (
                  <li key={l.url}>
                    <Link href={l.url} className="flex h-full flex-col rounded-lg border border-slate-200 bg-white p-3 hover:border-sky-400">
                      <span className="text-xs uppercase tracking-wide text-slate-500">{l.type}{l.destination ? ` · ${l.destination}` : ""}</span>
                      <span className="font-semibold text-slate-900">{l.title}</span>
                      {l.price ? <span className="text-sm text-orange-700">{l.price}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ))}
        {busy ? <p className="self-start text-sm text-slate-500">{labels.thinking}</p> : null}
        <div ref={end} />
      </div>
      {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2">
        <label htmlFor="assistant-input" className="sr-only">{labels.placeholder}</label>
        <input id="assistant-input" value={input} onChange={(e) => setInput(e.target.value)} maxLength={1500} placeholder={labels.placeholder}
          className="h-12 flex-1 rounded-md border border-slate-300 px-3 text-base outline-none focus:border-sky-700 focus:ring-2 focus:ring-sky-700/20" />
        <button disabled={busy} className="h-12 rounded-md bg-orange-600 px-5 font-semibold text-white hover:bg-orange-700 disabled:opacity-60">{labels.send}</button>
      </form>
    </div>
  );
}
