// Pretend flights for development and demos, used until a flight supplier account is approved.
// The same search always gives the same flights and prices, so a chosen fare can be found again and tests are repeatable.
// Routes follow real hubs (a Singapore Airlines flight from Penang to Tokyo goes via Singapore), but times and prices are made up.
import { findAirport, type Airport } from "@/lib/airports";
import type { FlightLeg } from "@/lib/search";
import type { Cabin, Extra, Fare, FlightProvider, FlightSearch, Offer, OrderAnswer, OrderRequest, PassengerPrice, Segment, Slice } from "./types";

type Carrier = {
  code: string;
  name: string;
  hub: string;
  country: string;
  lowCost: boolean;
  cabins: Cabin[];
  factor: number;
  minKm?: number;
  maxKm?: number;
  aircraft: [short: string, long: string];
};

const CARRIERS: Carrier[] = [
  { code: "MH", name: "Malaysia Airlines", hub: "KUL", country: "Malaysia", lowCost: false, cabins: ["economy", "business"], factor: 1.15, aircraft: ["Boeing 737-800", "Airbus A350-900"] },
  { code: "AK", name: "AirAsia", hub: "KUL", country: "Malaysia", lowCost: true, cabins: ["economy"], factor: 0.72, maxKm: 4500, aircraft: ["Airbus A320neo", "Airbus A321neo"] },
  { code: "D7", name: "AirAsia X", hub: "KUL", country: "Malaysia", lowCost: true, cabins: ["economy"], factor: 0.8, minKm: 2800, aircraft: ["Airbus A330-300", "Airbus A330-300"] },
  { code: "OD", name: "Batik Air Malaysia", hub: "KUL", country: "Malaysia", lowCost: false, cabins: ["economy", "business"], factor: 0.92, maxKm: 6000, aircraft: ["Boeing 737-8", "Airbus A330-300"] },
  { code: "SQ", name: "Singapore Airlines", hub: "SIN", country: "Singapore", lowCost: false, cabins: ["economy", "premium", "business", "first"], factor: 1.35, aircraft: ["Boeing 737-8", "Airbus A350-900"] },
  { code: "TR", name: "Scoot", hub: "SIN", country: "Singapore", lowCost: true, cabins: ["economy"], factor: 0.8, maxKm: 6500, aircraft: ["Airbus A320neo", "Boeing 787-9"] },
  { code: "TG", name: "Thai Airways", hub: "BKK", country: "Thailand", lowCost: false, cabins: ["economy", "business"], factor: 1.1, aircraft: ["Airbus A320", "Boeing 787-9"] },
  { code: "CX", name: "Cathay Pacific", hub: "HKG", country: "Hong Kong", lowCost: false, cabins: ["economy", "premium", "business", "first"], factor: 1.25, aircraft: ["Airbus A321neo", "Airbus A350-1000"] },
  { code: "EK", name: "Emirates", hub: "DXB", country: "United Arab Emirates", lowCost: false, cabins: ["economy", "premium", "business", "first"], factor: 1.3, minKm: 2500, aircraft: ["Boeing 777-300ER", "Airbus A380-800"] },
  { code: "QR", name: "Qatar Airways", hub: "DOH", country: "Qatar", lowCost: false, cabins: ["economy", "business", "first"], factor: 1.28, minKm: 2500, aircraft: ["Boeing 787-9", "Airbus A350-1000"] },
];

const CABIN_PRICE: Record<Cabin, number> = { economy: 1, premium: 1.7, business: 3.4, first: 6 };
const OFFER_MINUTES = 30;

// ---------- Repeatable random numbers ----------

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

/** A random number from 0 to 1 that is always the same for the same text. */
function rand(text: string): number {
  return hash(text) / 4294967296;
}

// ---------- Distances and time zones ----------

function km(a: Airport, b: Airport): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function localParts(ms: number, tz: string): { date: string; time: string; asUtc: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(ms).map((p) => [p.type, p.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const time = `${parts.hour}:${parts.minute}`;
  return { date, time, asUtc: Date.parse(`${date}T${time}:00Z`) };
}

/** The exact moment of a local clock time at an airport. */
function localToUtc(date: string, minutes: number, tz: string): number {
  const wall = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000;
  let guess = wall;
  for (let i = 0; i < 2; i++) guess = wall - (localParts(guess, tz).asUtc - guess);
  return guess;
}

const local = (ms: number, tz: string) => {
  const p = localParts(ms, tz);
  return `${p.date}T${p.time}`;
};

const round5 = (n: number) => Math.round(n / 5) * 5;

// ---------- Flights ----------

function flyMinutes(a: Airport, b: Airport): number {
  return round5((km(a, b) / 780) * 60 + 25);
}

/** The airports a carrier flies through on this leg: [from, to] for a direct flight, [from, hub, to] for one stop. Null when it does not fly it. */
function routeFor(c: Carrier, from: Airport, to: Airport, seed: string): Airport[] | null {
  const distance = km(from, to);
  if (c.minKm && distance < c.minKm) return null;
  // Foreign airlines do not sell flights inside another country.
  if (from.country === to.country && from.country !== c.country) return null;
  const hub = findAirport(c.hub)!;
  const domestic = from.country === c.country && to.country === c.country;
  const direct = from.code === hub.code || to.code === hub.code || (domestic && rand(`${seed}:direct`) < 0.6);
  const route = direct ? [from, to] : [from, hub, to];
  if (!direct && km(from, hub) + km(hub, to) > distance * 1.6) return null;
  for (let i = 0; i < route.length - 1; i++) {
    if (c.maxKm && km(route[i]!, route[i + 1]!) > c.maxKm) return null;
  }
  return route;
}

function sliceOptions(c: Carrier, leg: FlightLeg): Slice[] {
  const from = findAirport(leg.from);
  const to = findAirport(leg.to);
  if (!from || !to) return [];
  const seed = `${c.code}:${leg.from}:${leg.to}`;
  const route = routeFor(c, from, to, seed);
  if (!route) return [];
  const daySeed = `${seed}:${leg.date}`;
  const count = 1 + Math.floor(rand(`${daySeed}:count`) * 3);
  const slices: Slice[] = [];
  for (let n = 0; n < count; n++) {
    const s = `${daySeed}:${n}`;
    // Departures spread over the day: early morning, midday and evening.
    const startMin = round5((6 + n * 5.5 + rand(`${s}:hour`) * 4.5) * 60);
    let at = localToUtc(leg.date, Math.min(startMin, 23 * 60 + 30), from.tz);
    const segments: Segment[] = [];
    for (let i = 0; i < route.length - 1; i++) {
      const a = route[i]!;
      const b = route[i + 1]!;
      if (i > 0) at += round5(55 + rand(`${s}:wait${i}`) * 185) * 60_000;
      const minutes = flyMinutes(a, b);
      const arrive = at + minutes * 60_000;
      segments.push({
        carrier: c.code,
        carrierName: c.name,
        flightNumber: `${c.code}${100 + (hash(`${c.code}:${a.code}:${b.code}:${n}`) % 900)}`,
        aircraft: km(a, b) > 3000 ? c.aircraft[1] : c.aircraft[0],
        from: a.code,
        to: b.code,
        departAt: new Date(at).toISOString(),
        arriveAt: new Date(arrive).toISOString(),
        departLocal: local(at, a.tz),
        arriveLocal: local(arrive, b.tz),
        durationMin: minutes,
      });
      at = arrive;
    }
    const first = segments[0]!;
    const last = segments.at(-1)!;
    slices.push({ from: leg.from, to: leg.to, segments, durationMin: Math.round((Date.parse(last.arriveAt) - Date.parse(first.departAt)) / 60_000) });
  }
  return slices;
}

// ---------- Fares ----------

type Brand = Omit<Fare, "prices" | "total" | "currency" | "cabin"> & { factor: number };

function brandsFor(c: Carrier, cabin: Cabin, longHaul: boolean): Brand[] {
  const rm = (n: number) => n * 100;
  if (cabin === "first") {
    return [{ code: "FIRST", name: "First", factor: 1, cabinBagKg: 14, checkedBagKg: 50, changes: "free", refunds: "fee", refundFee: rm(300), seats: "all_free", meal: true }];
  }
  if (cabin === "business") {
    return [
      { code: "BIZ", name: "Business", factor: 1, cabinBagKg: 14, checkedBagKg: 40, changes: "fee", changeFee: rm(200), refunds: "fee", refundFee: rm(400), seats: "all_free", meal: true },
      { code: "BIZFLEX", name: "Business Flex", factor: 1.3, cabinBagKg: 14, checkedBagKg: 40, changes: "free", refunds: "free", seats: "all_free", meal: true },
    ];
  }
  if (cabin === "premium") {
    return [
      { code: "PREM", name: "Premium Economy", factor: 1, cabinBagKg: 10, checkedBagKg: 35, changes: "fee", changeFee: rm(150), refunds: "fee", refundFee: rm(300), seats: "standard_free", meal: true },
      { code: "PREMFLEX", name: "Premium Economy Flex", factor: 1.3, cabinBagKg: 10, checkedBagKg: 35, changes: "free", refunds: "fee", refundFee: rm(100), seats: "all_free", meal: true },
    ];
  }
  if (c.lowCost) {
    return [
      { code: "VALUE", name: "Value", factor: 1, cabinBagKg: 7, checkedBagKg: 0, changes: "fee", changeFee: rm(80), refunds: "not_allowed", seats: "paid", meal: false },
      { code: "VALUEPACK", name: "Value Pack", factor: 1.28, cabinBagKg: 7, checkedBagKg: 20, changes: "fee", changeFee: rm(80), refunds: "not_allowed", seats: "standard_free", meal: true },
      { code: "PREMIUMFLEX", name: "Premium Flex", factor: 1.65, cabinBagKg: 7, checkedBagKg: 20, changes: "free", refunds: "fee", refundFee: rm(50), seats: "all_free", meal: true },
    ];
  }
  return [
    { code: "LITE", name: "Economy Lite", factor: 1, cabinBagKg: 7, checkedBagKg: 0, changes: "fee", changeFee: rm(150), refunds: "not_allowed", seats: "paid", meal: true },
    { code: "BASIC", name: "Economy Basic", factor: 1.18, cabinBagKg: 7, checkedBagKg: longHaul ? 30 : 20, changes: "fee", changeFee: rm(100), refunds: "fee", refundFee: rm(200), seats: "standard_free", meal: true },
    { code: "FLEX", name: "Economy Flex", factor: 1.5, cabinBagKg: 7, checkedBagKg: longHaul ? 35 : 30, changes: "free", refunds: "free", seats: "all_free", meal: true },
  ];
}

function daysAhead(date: string): number {
  const today = Date.parse(`${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date())}T00:00:00Z`);
  return Math.round((Date.parse(`${date}T00:00:00Z`) - today) / 86_400_000);
}

/** One adult's fare in RM for a slice, before the brand: distance, airline, cabin, stops, booking time and the time of day. */
function sliceBase(c: Carrier, slice: Slice, cabin: Cabin, date: string): { base: number; taxes: number } {
  const distance = slice.segments.reduce((sum, s) => sum + km(findAirport(s.from)!, findAirport(s.to)!), 0);
  const stops = slice.segments.length - 1;
  const ahead = daysAhead(date);
  const advance = ahead < 7 ? 1.35 : ahead < 21 ? 1.15 : 1;
  const demand = 0.85 + rand(`${slice.segments.map((s) => s.flightNumber).join()}:${date}:demand`) * 0.4;
  const base = (60 + distance * 0.085) * c.factor * CABIN_PRICE[cabin] * advance * demand * (stops ? 0.92 : 1);
  const taxes = 35 + distance * 0.012 + stops * 20;
  return { base, taxes };
}

function priceFare(brand: Brand, legs: { base: number; taxes: number }[], search: FlightSearch, cabin: Cabin): Fare {
  const base = legs.reduce((s, l) => s + l.base, 0) * brand.factor;
  const taxes = legs.reduce((s, l) => s + l.taxes, 0);
  const sen = (rm: number) => Math.round(rm * 100);
  const { adults, children, infants } = search.passengers;
  const prices: PassengerPrice[] = [
    { type: "adult" as const, count: adults, base: sen(base), taxes: sen(taxes) },
    { type: "child" as const, count: children, base: sen(base * 0.75), taxes: sen(taxes) },
    { type: "infant" as const, count: infants, base: sen(base * 0.1), taxes: sen(taxes * 0.3) },
  ].filter((p) => p.count > 0);
  const { factor, ...rest } = brand;
  void factor;
  return { ...rest, cabin, prices, total: prices.reduce((s, p) => s + p.count * (p.base + p.taxes), 0), currency: "MYR" };
}

// ---------- Offers ----------

function buildOffers(search: FlightSearch): Offer[] {
  const expiresAt = new Date(Date.now() + OFFER_MINUTES * 60_000).toISOString();
  const offers = new Map<string, Offer>();
  for (const c of CARRIERS) {
    if (!c.cabins.includes(search.cabin)) continue;
    const options = search.legs.map((leg) => sliceOptions(c, leg));
    if (options.some((o) => o.length === 0)) continue;
    const most = Math.max(...options.map((o) => o.length));
    for (let n = 0; n < most; n++) {
      // Offer n takes the n-th flight of each leg, so a return trip pairs a morning flight out with a morning flight back.
      const slices = options.map((o) => o[Math.min(n, o.length - 1)]!);
      const id = slices.map((s) => s.segments.map((g) => g.flightNumber).join(".")).join("_");
      if (offers.has(id)) continue;
      const longHaul = slices.some((s) => s.durationMin > 6 * 60);
      const legPrices = slices.map((s, i) => sliceBase(c, s, search.cabin, search.legs[i]!.date));
      const fares = brandsFor(c, search.cabin, longHaul).map((b) => priceFare(b, legPrices, search, search.cabin));
      offers.set(id, { id, owner: { code: c.code, name: c.name }, slices, fares, expiresAt });
    }
  }
  return [...offers.values()];
}

// ---------- Extras and tickets ----------

function testExtras(offer: Offer, fare: Fare): Extra[] {
  const lowCost = CARRIERS.find((c) => c.code === offer.owner.code)?.lowCost ?? false;
  const legs = offer.slices.length;
  const extras: Extra[] = [];
  if (fare.checkedBagKg < 40) {
    extras.push({ code: "BAG20", name: "Extra checked bag, 20 kg", description: "On every flight of this trip.", amount: legs * (lowCost ? 4500 : 9000), infants: false });
  }
  if (fare.seats === "paid") {
    extras.push({ code: "SEAT", name: "Choose a standard seat", description: "Pick your seat when you check in, on every flight.", amount: legs * 2000, infants: false });
  }
  if (!fare.meal) {
    extras.push({ code: "MEAL", name: "Hot meal", description: "One meal on every flight.", amount: legs * 1800, infants: false });
  }
  return extras;
}

/**
 * Test answers, chosen by the first traveller's surname so every case can be tried:
 * PENDING: the airline holds the booking but issues tickets later. FAIL: the airline refuses. Anything else: issued.
 */
function testOrder(request: OrderRequest, later: boolean): OrderAnswer {
  const surname = request.passengers[0]?.surname.toUpperCase() ?? "";
  if (surname === "FAIL") return { status: "failed", reason: "The airline could not book these seats (test)." };
  const seed = hash(request.idempotencyKey);
  const pnr = Array.from({ length: 6 }, (_, i) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[(seed >>> (i * 5)) % 32]).join("");
  if (surname === "PENDING" && !later) return { status: "pending", pnr };
  return {
    status: "issued",
    pnr,
    tickets: request.passengers.map((p, i) => ({ passengerId: p.id, number: `999-${String(hash(`${request.idempotencyKey}:${i}`) % 10_000_000_000).padStart(10, "0")}` })),
  };
}

export const testFlights: FlightProvider = {
  testData: true,
  async search(search) {
    return buildOffers(search);
  },
  async getOffer(search, offerId) {
    return buildOffers(search).find((o) => o.id === offerId) ?? null;
  },
  extras: testExtras,
  async createOrder(request) {
    return testOrder(request, false);
  },
  async checkOrder(_pnr, request) {
    return testOrder(request, true);
  },
};
