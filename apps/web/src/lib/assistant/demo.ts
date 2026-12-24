// The assistant without an AI key: a simple trip planner that uses EW Travel's own listings.
// Costs that are not listing prices are rough ranges and always called estimates.
import "server-only";
import { AIRPORTS } from "@/lib/airports";
import type { Locale } from "@/lib/i18n";
import { allListings, type Listing } from "./listings";

/** Rough daily spend per person for food, local transport and entry fees, in RM. Shown only as an estimate. */
const DAILY: Record<string, [number, number]> = {
  Malaysia: [150, 300], Thailand: [180, 350], Indonesia: [180, 350], Vietnam: [150, 300], Singapore: [300, 550], Japan: [400, 700],
  "South Korea": [350, 600], Australia: [400, 700], "Saudi Arabia": [250, 500], Turkey: [250, 450],
};

const PLACES: { name: string; country: string }[] = [
  ...AIRPORTS.map((a) => ({ name: a.city, country: a.country })),
  { name: "Bali", country: "Indonesia" }, { name: "Kyoto", country: "Japan" }, { name: "Langkawi", country: "Malaysia" },
  { name: "Mecca", country: "Saudi Arabia" }, { name: "Makkah", country: "Saudi Arabia" }, { name: "Kinabalu", country: "Malaysia" },
  { name: "Sabah", country: "Malaysia" }, { name: "Penang", country: "Malaysia" }, { name: "Japan", country: "Japan" },
  { name: "Thailand", country: "Thailand" }, { name: "Indonesia", country: "Indonesia" }, { name: "Singapore", country: "Singapore" },
  { name: "Malaysia", country: "Malaysia" }, { name: "Vietnam", country: "Vietnam" }, { name: "Korea", country: "South Korea" },
];

const DAY_IDEAS = [
  ["Arrive and settle in", "Check in, walk the old town or main street, and have dinner at a local food market."],
  ["Main sights", "Spend the morning at the best-known sights and join a guided tour in the afternoon."],
  ["Nature and markets", "Head out for a park, beach or hill in the morning, then browse a local market."],
  ["Free day", "Leave room for a cooking class, a spa or anything you found along the way."],
  ["Day trip", "Take a day trip to a nearby town or island."],
];

const M = {
  en: {
    estimate: "Estimate", perDay: "per person per day for food, local transport and entry fees",
    day: "Day", last: "Last day", lastText: "Pack, check out and transfer to the airport.",
    ask: "Tell me where you would like to go and for how many days, for example: \"Plan 3 days in Bali\". Here are some trips you can book with us:",
    intro: (d: number, place: string) => `Here is a ${d}-day plan for ${place}.`,
    budget: (rm: string, lo: number, hi: number) => `Your budget is ${rm}. After daily spending, that leaves about RM ${lo.toLocaleString("en-MY")} to RM ${hi.toLocaleString("en-MY")} per person for flights and hotels (estimate).`,
    book: "You can book these with EW Travel:", none: "We have no listings there yet. Our team can arrange it: send a request from the Corporate travel or package pages.",
  },
  ms: {
    estimate: "Anggaran", perDay: "seorang sehari untuk makanan, pengangkutan tempatan dan tiket masuk",
    day: "Hari", last: "Hari terakhir", lastText: "Berkemas, daftar keluar dan ke lapangan terbang.",
    ask: "Beritahu saya destinasi dan berapa hari, contohnya: \"Rancang 3 hari di Bali\". Ini beberapa percutian yang boleh ditempah dengan kami:",
    intro: (d: number, place: string) => `Ini rancangan ${d} hari untuk ${place}.`,
    budget: (rm: string, lo: number, hi: number) => `Bajet anda ${rm}. Selepas perbelanjaan harian, baki kira-kira RM ${lo.toLocaleString("en-MY")} hingga RM ${hi.toLocaleString("en-MY")} seorang untuk penerbangan dan hotel (anggaran).`,
    book: "Anda boleh menempah ini dengan EW Travel:", none: "Kami belum ada senarai di sana. Pasukan kami boleh mengaturnya: hantar permintaan dari halaman pakej atau perjalanan korporat.",
  },
};

export async function demoAnswer(question: string, locale: Locale): Promise<{ text: string; listings: Listing[] }> {
  const m = M[locale];
  const lower = question.toLowerCase();
  const place = PLACES.filter((p) => new RegExp(`\\b${p.name.toLowerCase()}\\b`).test(lower)).sort((a, b) => b.name.length - a.name.length)[0];
  const all = await allListings();
  if (!place) return { text: m.ask, listings: all.filter((l) => l.type === "package").slice(0, 4) };

  const days = Math.min(14, Math.max(1, Number(/(\d{1,2})\s*-?\s*(?:day|days|hari|d\b)/i.exec(question)?.[1] ?? 3)));
  const budget = /rm\s?([\d,]+)/i.exec(question)?.[1];
  const key = (s: string | null) => (s ?? "").toLowerCase();
  const matches = all.filter((l) => key(l.destination).includes(place.name.toLowerCase()) || key(l.title).includes(place.name.toLowerCase())
    || key(l.destination).includes(place.country.toLowerCase()));
  const lines = [m.intro(days, place.name)];
  for (let d = 1; d <= days; d++) {
    const [title, text] = d === days && days > 1 ? [m.last, m.lastText] : DAY_IDEAS[Math.min(d - 1, DAY_IDEAS.length - 1)]!;
    const pick = d > 1 && d < days ? matches.filter((l) => l.type === "activity")[d - 2] : undefined;
    lines.push(`${m.day} ${d}: ${title}. ${text}${pick ? ` (${pick.title}, ${pick.price ?? ""})` : ""}`);
  }
  const [lo, hi] = DAILY[place.country] ?? [250, 500];
  lines.push(`${m.estimate}: RM ${lo} to RM ${hi} ${m.perDay}.`);
  const total = budget ? Number(budget.replace(/,/g, "")) : 0;
  if (total > 0) lines.push(m.budget(`RM ${total.toLocaleString("en-MY")}`, Math.max(0, total - hi * days), Math.max(0, total - lo * days)));
  lines.push(matches.length ? m.book : m.none);
  return { text: lines.join("\n"), listings: matches.slice(0, 6) };
}
