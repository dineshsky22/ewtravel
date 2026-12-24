// Pretend hotels for development and demos, used until a hotel supplier account is approved.
// The same search always gives the same hotels and prices. Names are made up; areas and city centres are real.
import { createHash } from "node:crypto";
import { DESTINATIONS, findDestination, TAXES, type Destination } from "./destinations";
import type { Amenity, Hotel, HotelProvider, HotelResult, HotelSearch, RoomOption } from "./types";

function hash(text: string): number {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}
const rand = (text: string) => hash(text) / 4294967296;
const pick = <T,>(list: readonly T[], seed: string) => list[Math.floor(rand(seed) * list.length)]!;

const FIRST = ["Grand", "Royal", "Seri", "Park", "Harbour", "Garden", "Sky", "Heritage", "Orchid", "Palm", "Riverside", "Central", "Bayview", "Imperial", "Lotus", "Cendana", "Meranti", "Saffron"];
const LAST = ["Hotel", "Suites", "Inn", "Residences", "Boutique Hotel", "Hotel & Spa", "Lodge"];
const STREETS = ["Jalan Utama", "Main Street", "Harbour Road", "Station Road", "Market Street", "Garden Avenue", "Riverside Walk"];

type Template = { key: string; name: string; bed: string; size: number; maxAdults: number; maxChildren: number; maxOccupancy: number; factor: number; minStars: number };
const TEMPLATES: Template[] = [
  { key: "STQ", name: "Standard Queen Room", bed: "1 queen bed", size: 22, maxAdults: 2, maxChildren: 1, maxOccupancy: 2, factor: 1, minStars: 0 },
  { key: "SUT", name: "Superior Twin Room", bed: "2 single beds", size: 26, maxAdults: 2, maxChildren: 1, maxOccupancy: 3, factor: 1.12, minStars: 0 },
  { key: "DLK", name: "Deluxe King Room", bed: "1 king bed", size: 32, maxAdults: 3, maxChildren: 2, maxOccupancy: 3, factor: 1.35, minStars: 3 },
  { key: "FAM", name: "Family Room", bed: "1 king bed and 2 single beds", size: 42, maxAdults: 4, maxChildren: 3, maxOccupancy: 5, factor: 1.85, minStars: 2 },
  { key: "JRS", name: "Junior Suite", bed: "1 king bed and a sofa bed", size: 55, maxAdults: 3, maxChildren: 2, maxOccupancy: 4, factor: 2.4, minStars: 4 },
];
const STAR_PRICE: Record<number, number> = { 2: 90, 3: 160, 4: 290, 5: 520 };

function km(d: Destination, lat: number, lon: number) {
  const dy = (lat - d.lat) * 111;
  const dx = (lon - d.lon) * 111 * Math.cos((d.lat * Math.PI) / 180);
  return Math.round(Math.hypot(dx, dy) * 10) / 10;
}

function hotelsIn(d: Destination): Hotel[] {
  const count = 14 + Math.floor(rand(`${d.key}:count`) * 8);
  return Array.from({ length: count }, (_, n) => {
    const s = `${d.key}:${n}`;
    const stars = 2 + Math.floor(rand(`${s}:stars`) * 4);
    const [area, east, north] = pick(d.areas, `${s}:area`);
    const lat = d.lat + (north + (rand(`${s}:y`) - 0.5) * 1.4) / 111;
    const lon = d.lon + (east + (rand(`${s}:x`) - 0.5) * 1.4) / (111 * Math.cos((d.lat * Math.PI) / 180));
    const amenities: Amenity[] = (["wifi", "pool", "parking", "gym", "spa", "shuttle", "restaurant", "family", "beach"] as const).filter((a) => {
      if (a === "wifi") return true;
      if (a === "beach") return !!d.beach && rand(`${s}:beach`) < 0.4;
      const chance = { pool: 0.25 + stars * 0.12, parking: 0.6, gym: stars * 0.17, spa: (stars - 2) * 0.25, shuttle: 0.3, restaurant: 0.3 + stars * 0.13, family: 0.5 }[a];
      return rand(`${s}:${a}`) < chance;
    });
    const name = n % 5 === 4 ? `The ${area} ${pick(LAST, `${s}:last`)}` : `${pick(FIRST, `${s}:first`)} ${d.city} ${pick(LAST, `${s}:last`)}`;
    return {
      id: `${d.key}-${n + 1}`,
      name,
      stars,
      rating: Math.round((5.8 + stars * 0.55 + rand(`${s}:rating`) * 1.6) * 10) / 10,
      reviews: 40 + Math.floor(rand(`${s}:reviews`) * 2400),
      city: d.city,
      country: d.country,
      area,
      address: `${10 + Math.floor(rand(`${s}:no`) * 190)} ${pick(STREETS, `${s}:street`)}, ${area}, ${d.city}`,
      lat, lon,
      distanceKm: km(d, lat, lon),
      amenities,
      description: `A ${stars}-star hotel in ${area}, ${km(d, lat, lon)} km from the centre of ${d.city}.`,
      checkInFrom: stars >= 4 ? "15:00" : "14:00",
      checkOutBy: "12:00",
      currency: "MYR",
      taxes: TAXES[d.country] ?? { lines: [{ name: "Taxes and fees", percent: 10 }] },
    };
  });
}

function dayOfWeek(date: string) {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

function nights(checkin: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(`${checkin}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

function roomsFor(d: Destination, hotel: Hotel, search: HotelSearch): RoomOption[] {
  const base = STAR_PRICE[hotel.stars]! * d.level * (0.85 + rand(`${hotel.id}:price`) * 0.4);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
  const cancelBy = (() => {
    const c = new Date(`${search.checkin}T00:00:00Z`);
    c.setUTCDate(c.getUTCDate() - 3);
    const v = c.toISOString().slice(0, 10);
    return v >= today ? v : null;
  })();
  const options: RoomOption[] = [];
  for (const t of TEMPLATES) {
    if (hotel.stars < t.minStars || (t.key === "FAM" && !hotel.amenities.includes("family"))) continue;
    if (rand(`${hotel.id}:${t.key}:offered`) < 0.15) continue;
    const nightly = nights(search.checkin, search.nights).map((night) => {
      const weekend = [5, 6].includes(dayOfWeek(night)) ? 1.15 : 1;
      const demand = 0.92 + rand(`${hotel.id}:${night}`) * 0.18;
      return Math.round(base * t.factor * weekend * demand) * 100;
    });
    const left = 1 + Math.floor(rand(`${hotel.id}:${t.key}:${search.checkin}:left`) * 5);
    const common = { name: t.name, bed: t.bed, sizeSqm: t.size, maxAdults: t.maxAdults, maxChildren: t.maxChildren, maxOccupancy: t.maxOccupancy, left };
    options.push({ ...common, code: `${t.key}-RO-NR`, board: "room_only", refundable: false, freeCancelUntil: null, nightly: nightly.map((p) => Math.round(p * 0.9 / 100) * 100) });
    if (cancelBy) options.push({ ...common, code: `${t.key}-RO-FC`, board: "room_only", refundable: true, freeCancelUntil: cancelBy, nightly });
    options.push({ ...common, code: `${t.key}-BB-${cancelBy ? "FC" : "NR"}`, board: "breakfast", refundable: !!cancelBy, freeCancelUntil: cancelBy, nightly });
  }
  return options;
}

function results(search: HotelSearch): HotelResult[] {
  const found = findDestination(search.destination);
  if (!found) return [];
  return hotelsIn(found.destination)
    .filter((h) => !found.area || h.area === found.area)
    .map((hotel) => ({ hotel, rooms: roomsFor(found.destination, hotel, search) }));
}

export const testHotels: HotelProvider = {
  testData: true,
  commissionPercent: 12,
  // A lead guest with the surname "Fail" is refused, to test what happens when a hotel says no.
  async book(request) {
    if (request.rooms.some((r) => /\bfail$/i.test(r.leadGuest.trim()))) return { status: "failed", message: "The hotel has no rooms left at this rate." };
    const code = createHash("sha256").update(request.idempotencyKey).digest("hex").slice(0, 8).toUpperCase();
    return { status: "confirmed", supplierReference: `HTL-${code}` };
  },
  async cancel() {
    return { ok: true };
  },
  async search(search) {
    return results(search);
  },
  async getHotel(search, hotelId) {
    const d = DESTINATIONS.find((x) => hotelId.startsWith(`${x.key}-`));
    const hotel = d ? hotelsIn(d).find((h) => h.id === hotelId) : undefined;
    return d && hotel ? { hotel, rooms: roomsFor(d, hotel, search) } : null;
  },
};
