// Holiday package details, kept in products.details for products of type "package".
// Plain module: the admin form, the package page and the booking engine all use it.

export const PACKAGE_CATEGORIES = [
  ["beach", "Beach and islands"],
  ["city", "City breaks"],
  ["nature", "Nature and adventure"],
  ["family", "Family holidays"],
  ["honeymoon", "Honeymoon"],
  ["pilgrimage", "Umrah and pilgrimage"],
  ["domestic", "Malaysia getaways"],
] as const;
export type PackageCategory = (typeof PACKAGE_CATEGORIES)[number][0];

export type ItineraryDay = { title: string; text: string };
/** A price type such as "Adult, twin sharing". Amounts are whole sen per person. */
export type PriceType = { key: string; label: string; amount: number };

export type PackageDetails = {
  category?: PackageCategory;
  destination?: string;
  days?: number;
  nights?: number;
  itinerary?: ItineraryDay[];
  exclusions?: string[];
  priceTypes?: PriceType[];
  /** Fixed departure dates. Empty means any date. */
  departures?: string[];
};

export const categoryLabel = (key: string | undefined) => PACKAGE_CATEGORIES.find(([k]) => k === key)?.[1] ?? "";
export const isCategory = (v: unknown): v is PackageCategory => PACKAGE_CATEGORIES.some(([k]) => k === v);

// ---------- The admin's text boxes ----------

/** Days are separated by an empty line. The first line of a day is its title, the rest its description. */
export function parseItinerary(text: string): ItineraryDay[] {
  return text.split(/\r?\n\s*\r?\n/).map((block) => block.trim()).filter(Boolean).map((block) => {
    const [title = "", ...rest] = block.split(/\r?\n/);
    return { title: title.trim().slice(0, 150), text: rest.join("\n").trim().slice(0, 2000) };
  });
}
export const itineraryText = (days: ItineraryDay[] = []) => days.map((d) => [d.title, d.text].filter(Boolean).join("\n")).join("\n\n");

/** One price type per line: "Adult, twin sharing | 2490.00". */
export function parsePriceTypes(text: string): { types: PriceType[]; error: string | null } {
  const types: PriceType[] = [];
  for (const line of text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const [label = "", price = ""] = line.split("|").map((x) => x.trim());
    const match = /^\d{1,7}(\.\d{1,2})?$/.exec(price.replace(/,/g, ""));
    if (!label || !match) return { types: [], error: `Write each price as "Label | 1250.00". Check: ${line.slice(0, 60)}` };
    const key = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || `type-${types.length + 1}`;
    if (types.some((t) => t.key === key)) return { types: [], error: `Two prices have the same name: ${label}` };
    types.push({ key, label: label.slice(0, 80), amount: Math.round(Number(price.replace(/,/g, "")) * 100) });
  }
  if (types.length > 8) return { types: [], error: "Use at most 8 price types." };
  return { types, error: null };
}
export const priceTypesText = (types: PriceType[] = []) => types.map((t) => `${t.label} | ${(t.amount / 100).toFixed(2)}`).join("\n");

/** One date per line, YYYY-MM-DD. */
export function parseDepartures(text: string): { dates: string[]; error: string | null } {
  const dates = text.split(/[\r\n,]+/).map((d) => d.trim()).filter(Boolean);
  const bad = dates.find((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)));
  if (bad) return { dates: [], error: `Write dates as 2027-03-15. Check: ${bad}` };
  return { dates: [...new Set(dates)].sort(), error: null };
}

export const lines = (text: string) => text.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
