// One question to the travel assistant, from the website or the apps.
import "server-only";
import { and, count, eq, gt } from "drizzle-orm";
import { getDb } from "@/db/client";
import { assistantRequests } from "@/db/schema";
import type { Locale } from "@/lib/i18n";
import { claudeAnswer, claudeEnabled } from "./claude";
import { demoAnswer } from "./demo";
import { isEmergency, sosAnswer, type SosAnswer } from "./emergency";
import type { Listing } from "./listings";

export type Turn = { role: "user" | "assistant"; content: string };
export type AssistantReply = { text: string; listings: Listing[]; sos: SosAnswer | null; provider: "claude" | "demo" | "sos" };

const HOURLY_LIMIT = 30;
const MAX_TURNS = 20;
const MAX_CHARS = 1500;

/** Reads the conversation sent by a browser or app. Null when it is not a usable conversation. */
export function readTurns(value: unknown): Turn[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const turns = value.slice(-MAX_TURNS).map((t) => {
    const r = t as { role?: unknown; content?: unknown };
    return (r.role === "user" || r.role === "assistant") && typeof r.content === "string" ? { role: r.role, content: r.content.trim().slice(0, MAX_CHARS) } as Turn : null;
  });
  if (turns.some((t) => !t || !t.content)) return null;
  // The API needs the conversation to start with the person and end with their question.
  while (turns[0]?.role === "assistant") turns.shift();
  return turns.length && turns.at(-1)!.role === "user" ? (turns as Turn[]) : null;
}

/** Phone-like numbers next to calling words, in case a model writes one anyway. */
const CALL_NUMBER = /\b(call|dial|phone|hotline|telephone|contact|hubungi|telefon|nombor)\b([^.\n]{0,40}?)(\+?\d[\d\s-]{2,}\d)/gi;

export async function ask(turns: Turn[], locale: Locale, who: { ip: string | null; userId: string | null }): Promise<AssistantReply | "busy"> {
  const question = turns.at(-1)!.content;
  if (isEmergency(question)) {
    const sos = await sosAnswer(question);
    const text = locale === "ms"
      ? "Jika anda dalam bahaya, hubungi nombor kecemasan tempatan sekarang. Halaman SOS menunjukkan nombor rasmi yang telah disemak."
      : "If you are in danger, call the local emergency number now. The SOS page shows the checked official numbers.";
    return { text, listings: [], sos, provider: "sos" };
  }

  const db = getDb();
  if (who.ip) {
    const [recent] = await db.select({ n: count() }).from(assistantRequests)
      .where(and(eq(assistantRequests.ip, who.ip), gt(assistantRequests.createdAt, new Date(Date.now() - 3_600_000))));
    if ((recent?.n ?? 0) >= HOURLY_LIMIT) return "busy";
  }
  const useClaude = claudeEnabled();
  await db.insert(assistantRequests).values({ ip: who.ip, userId: who.userId, provider: useClaude ? "claude" : "demo" });

  if (useClaude) {
    try {
      const { text, listings } = await claudeAnswer(turns, locale);
      return { text: text.replace(CALL_NUMBER, (_m, word: string, gap: string) => `${word}${gap}(see the SOS page)`), listings, sos: null, provider: "claude" };
    } catch (e) {
      console.error("assistant: Claude request failed, using the demo planner", e);
    }
  }
  const { text, listings } = await demoAnswer(question, locale);
  return { text, listings, sos: null, provider: "demo" };
}
