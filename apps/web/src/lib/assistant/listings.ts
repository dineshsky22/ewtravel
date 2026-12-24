// Finds real EW Travel listings for the assistant. Only these links are ever shown with an answer.
import "server-only";
import { listProducts } from "@/lib/content/items";
import { formatMoney } from "@/lib/money";
import type { PackageDetails } from "@/lib/packages";

export type Listing = { title: string; type: string; url: string; price: string | null; destination: string | null; days: number | null; summary: string | null };

const words = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2);
const STOP = new Set(["the", "and", "for", "with", "trip", "day", "days", "plan", "want", "going", "visit", "travel", "holiday", "package", "packages", "some", "what", "can", "you", "please", "nak", "dan", "untuk", "hari"]);

export async function allListings(): Promise<Listing[]> {
  const rows = await listProducts({ limit: 200 });
  return rows.filter((r) => r.type !== "flight").map((r) => {
    const d = r.details as PackageDetails & { city?: string };
    return {
      title: r.en?.title ?? r.slug, type: r.type, url: `/products/${r.slug}`,
      price: r.priceFrom !== null ? `from ${formatMoney(r.priceFrom, r.currency)}` : null,
      destination: d.destination ?? d.city ?? null, days: typeof d.days === "number" ? d.days : null, summary: r.en?.summary ?? null,
    };
  });
}

/** Listings matching the words of a question, best first. */
export async function searchListings(query: string, type = "any", limit = 6): Promise<Listing[]> {
  const want = words(query).filter((w) => !STOP.has(w));
  const all = (await allListings()).filter((l) => type === "any" || l.type === type);
  if (!want.length) return all.slice(0, limit);
  return all
    .map((l) => {
      const hay = words(`${l.title} ${l.destination ?? ""} ${l.summary ?? ""} ${l.type}`);
      return { l, score: want.filter((w) => hay.some((h) => h === w || (w.length > 4 && h.startsWith(w)))).length };
    })
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit).map((x) => x.l);
}
