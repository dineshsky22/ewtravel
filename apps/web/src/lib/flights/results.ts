// Sorting, filtering and wording for flight results. Used by the results page in the browser and by the app API.
import type { Fare, Offer, Slice } from "./types";

export const SORTS = { best: "Best", cheapest: "Cheapest", fastest: "Fastest", earliest: "Earliest departure", latest: "Latest departure" } as const;
export type Sort = keyof typeof SORTS;

/** Parts of the day, by the local departure time. */
export const TIMES = { morning: ["Morning", 5, 12], afternoon: ["Afternoon", 12, 18], evening: ["Evening", 18, 24], night: ["Night", 0, 5] } as const;
export type TimeOfDay = keyof typeof TIMES;

export type Filters = {
  /** Most stops on every flight; null for any. */
  maxStops: number | null;
  /** Airline codes to show; empty for all. */
  airlines: string[];
  /** Parts of the day per leg; empty for any. */
  times: TimeOfDay[][];
  /** Highest total price in sen; null for any. */
  maxPrice: number | null;
  /** Only fares with a checked bag. */
  checkedBag: boolean;
};

export const NO_FILTERS: Filters = { maxStops: null, airlines: [], times: [], maxPrice: null, checkedBag: false };

export const stops = (s: Slice) => s.segments.length - 1;
export const cheapest = (o: Offer): Fare => o.fares[0]!;
export const totalMinutes = (o: Offer) => o.slices.reduce((sum, s) => sum + s.durationMin, 0);
const departMinutes = (s: Slice) => {
  const [h, m] = s.segments[0]!.departLocal.slice(11, 16).split(":").map(Number);
  return h! * 60 + m!;
};

export function timeOfDay(s: Slice): TimeOfDay {
  const hour = Math.floor(departMinutes(s) / 60);
  return (Object.keys(TIMES) as TimeOfDay[]).find((k) => hour >= TIMES[k][1] && hour < TIMES[k][2])!;
}

/** The fares that pass the filters, cheapest first. */
export function faresFor(o: Offer, f: Filters): Fare[] {
  return [...o.fares].filter((fare) => !f.checkedBag || fare.checkedBagKg > 0).sort((a, b) => a.total - b.total);
}

export function applyFilters(offers: Offer[], f: Filters): Offer[] {
  return offers.filter((o) => {
    if (f.maxStops !== null && o.slices.some((s) => stops(s) > f.maxStops!)) return false;
    if (f.airlines.length && !f.airlines.includes(o.owner.code)) return false;
    if (o.slices.some((s, i) => (f.times[i]?.length ?? 0) > 0 && !f.times[i]!.includes(timeOfDay(s)))) return false;
    const fares = faresFor(o, f);
    if (!fares.length) return false;
    return f.maxPrice === null || fares[0]!.total <= f.maxPrice;
  });
}

export function sortOffers(offers: Offer[], sort: Sort, f: Filters = NO_FILTERS): Offer[] {
  const price = (o: Offer) => faresFor(o, f)[0]?.total ?? Number.MAX_SAFE_INTEGER;
  const depart = (o: Offer) => Date.parse(o.slices[0]!.segments[0]!.departAt);
  const minPrice = Math.min(...offers.map(price));
  const minTime = Math.min(...offers.map(totalMinutes));
  // Best weighs price and travel time, with a small penalty for each stop.
  const best = (o: Offer) => price(o) / minPrice + (0.6 * totalMinutes(o)) / minTime + 0.15 * o.slices.reduce((n, s) => n + stops(s), 0);
  const key: Record<Sort, (o: Offer) => number> = {
    best, cheapest: price, fastest: totalMinutes, earliest: depart, latest: (o) => -depart(o),
  };
  return [...offers].sort((a, b) => key[sort](a) - key[sort](b) || price(a) - price(b) || a.id.localeCompare(b.id));
}

export function isSort(value: string | undefined): value is Sort {
  return !!value && Object.hasOwn(SORTS, value);
}

/** 135 becomes "2h 15m". */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

/** How many days after the departure date a time falls: "+1" for the next day. */
export function dayShift(fromLocal: string, toLocal: string): string {
  const days = Math.round((Date.parse(`${toLocal.slice(0, 10)}T00:00:00Z`) - Date.parse(`${fromLocal.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
  return days > 0 ? `+${days}` : days < 0 ? `${days}` : "";
}
