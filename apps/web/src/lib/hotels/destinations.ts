// Cities the test hotel data covers, with their centre, well-known areas and how taxes work there.
// Positions are approximate. A real hotel supplier brings its own destinations and exact hotel positions.
import type { TaxRules } from "./types";

export type Destination = {
  key: string;
  city: string;
  country: string;
  aliases: string[];
  lat: number;
  lon: number;
  /** Name and offset from the centre in km (east, north). */
  areas: [name: string, east: number, north: number][];
  /** Price level against Kuala Lumpur. */
  level: number;
  beach?: boolean;
};

const MALAYSIA_TAX: TaxRules = {
  lines: [{ name: "Service charge", percent: 10 }, { name: "SST", percent: 8 }],
  atHotel: { name: "Tourism tax", perRoomNight: 1000, note: "RM 10 per room per night, paid at the hotel by guests who are not Malaysian." },
};

export const TAXES: Record<string, TaxRules> = {
  Malaysia: MALAYSIA_TAX,
  Singapore: { lines: [{ name: "Service charge", percent: 10 }, { name: "GST", percent: 9 }] },
  Thailand: { lines: [{ name: "Service charge", percent: 10 }, { name: "VAT", percent: 7 }] },
  Indonesia: { lines: [{ name: "Service charge", percent: 10 }, { name: "Local tax", percent: 10 }] },
  Japan: { lines: [{ name: "Consumption tax", percent: 10 }] },
  "South Korea": { lines: [{ name: "Service charge", percent: 10 }, { name: "VAT", percent: 10 }] },
  Vietnam: { lines: [{ name: "Service charge", percent: 5 }, { name: "VAT", percent: 8 }] },
  "Hong Kong": { lines: [{ name: "Service charge", percent: 10 }] },
  "United Arab Emirates": { lines: [{ name: "Service charge", percent: 10 }, { name: "VAT", percent: 5 }, { name: "Municipality fee", percent: 7 }] },
  "United Kingdom": { lines: [{ name: "VAT", percent: 20 }] },
  Australia: { lines: [{ name: "GST", percent: 10 }] },
  India: { lines: [{ name: "GST", percent: 12 }] },
  "Saudi Arabia": { lines: [{ name: "VAT", percent: 15 }] },
};

export const DESTINATIONS: Destination[] = [
  { key: "kul", city: "Kuala Lumpur", country: "Malaysia", aliases: ["kl", "kuala lumpur"], lat: 3.148, lon: 101.699, level: 1,
    areas: [["Bukit Bintang", 0.4, -0.3], ["KLCC", 1.3, 0.6], ["Chinatown", -0.9, -0.8], ["KL Sentral", -2.2, -1.8], ["Bangsar", -3.4, -2.6]] },
  { key: "pen", city: "Penang", country: "Malaysia", aliases: ["george town", "georgetown", "pulau pinang"], lat: 5.414, lon: 100.329, level: 0.85, beach: true,
    areas: [["George Town Heritage Zone", 0.3, 0.2], ["Gurney Drive", -1.8, 2.2], ["Batu Ferringhi", -9.5, 9.8], ["Bayan Lepas", -2.5, -13]] },
  { key: "lgk", city: "Langkawi", country: "Malaysia", aliases: ["pantai cenang"], lat: 6.29, lon: 99.73, level: 1.1, beach: true,
    areas: [["Pantai Cenang", -2.5, -1.5], ["Kuah", 9.5, -3.4], ["Pantai Kok", -6.2, 6.8], ["Tanjung Rhu", 10.5, 12.6]] },
  { key: "bki", city: "Kota Kinabalu", country: "Malaysia", aliases: ["kk", "sabah"], lat: 5.98, lon: 116.073, level: 0.9, beach: true,
    areas: [["City Centre", 0, 0], ["Waterfront", -0.4, 0.3], ["Tanjung Aru", -2.8, -4.2], ["Likas", 2.1, 3.8]] },
  { key: "kch", city: "Kuching", country: "Malaysia", aliases: ["sarawak"], lat: 1.557, lon: 110.344, level: 0.75,
    areas: [["Waterfront", 0, 0.2], ["Padungan", 1.2, -0.3], ["Tabuan", 3.5, -3]] },
  { key: "mkz", city: "Melaka", country: "Malaysia", aliases: ["malacca"], lat: 2.195, lon: 102.249, level: 0.75,
    areas: [["Jonker Street", 0, 0], ["Klebang", -5.5, 3], ["Ayer Keroh", 9, 8]] },
  { key: "jhb", city: "Johor Bahru", country: "Malaysia", aliases: ["jb", "johor"], lat: 1.463, lon: 103.764, level: 0.8,
    areas: [["City Centre", 0, 0], ["Danga Bay", -4, 0.4], ["Iskandar Puteri", -14, -2]] },
  { key: "sin", city: "Singapore", country: "Singapore", aliases: ["sg"], lat: 1.29, lon: 103.852, level: 1.8,
    areas: [["Marina Bay", 0.9, -0.6], ["Orchard Road", -2, 1.6], ["Chinatown", -0.9, -0.9], ["Sentosa", -1.5, -4.2], ["Little India", 0.3, 1.8]] },
  { key: "bkk", city: "Bangkok", country: "Thailand", aliases: ["krung thep"], lat: 13.746, lon: 100.534, level: 0.85,
    areas: [["Sukhumvit", 2.8, -0.6], ["Siam", 0, 0], ["Silom", 0.2, -2.6], ["Riverside", -2.6, -2.8], ["Khao San", -4.6, 2.2]] },
  { key: "hkt", city: "Phuket", country: "Thailand", aliases: ["patong"], lat: 7.89, lon: 98.297, level: 1, beach: true,
    areas: [["Patong", -0.3, 0], ["Karon", -0.8, -5.6], ["Kata", -0.8, -8.5], ["Phuket Town", 9.8, -0.4]] },
  { key: "dps", city: "Bali", country: "Indonesia", aliases: ["denpasar", "kuta", "ubud", "seminyak"], lat: -8.69, lon: 115.168, level: 0.9, beach: true,
    areas: [["Seminyak", 0, 0], ["Kuta", 0.6, -3.3], ["Nusa Dua", 6.5, -13], ["Ubud", 13, 21], ["Canggu", -4.7, 3.3]] },
  { key: "sgn", city: "Ho Chi Minh City", country: "Vietnam", aliases: ["saigon", "hcmc"], lat: 10.776, lon: 106.701, level: 0.75,
    areas: [["District 1", 0, 0], ["District 3", -1.8, 0.8], ["Thao Dien", 4.5, 2.1]] },
  { key: "hkg", city: "Hong Kong", country: "Hong Kong", aliases: ["hk"], lat: 22.296, lon: 114.172, level: 1.9,
    areas: [["Tsim Sha Tsui", 0, 0], ["Central", -0.8, 1.9], ["Causeway Bay", 2.9, 1.6], ["Mong Kok", 0.2, 2.7]] },
  { key: "tyo", city: "Tokyo", country: "Japan", aliases: ["tokio"], lat: 35.681, lon: 139.767, level: 1.7,
    areas: [["Ginza", 0.6, -0.9], ["Shinjuku", -6.4, 0.3], ["Shibuya", -6.3, -2.9], ["Asakusa", 2.9, 3.7], ["Ueno", 0.8, 3.1]] },
  { key: "osa", city: "Osaka", country: "Japan", aliases: ["namba", "umeda"], lat: 34.69, lon: 135.501, level: 1.35,
    areas: [["Umeda", -0.3, 1.3], ["Namba", -0.3, -2.9], ["Shin-Osaka", 0.4, 4.6]] },
  { key: "sel", city: "Seoul", country: "South Korea", aliases: ["myeongdong"], lat: 37.566, lon: 126.978, level: 1.4,
    areas: [["Myeongdong", 0.7, -0.4], ["Gangnam", 6.2, -6.4], ["Hongdae", -6.5, 0.5], ["Itaewon", 1.8, -2.8]] },
  { key: "dxb", city: "Dubai", country: "United Arab Emirates", aliases: ["dubai marina"], lat: 25.197, lon: 55.274, level: 1.9, beach: true,
    areas: [["Downtown", 0, 0], ["Dubai Marina", -21.5, -5], ["Deira", 7.5, 7.6], ["Jumeirah", -8.6, -0.3]] },
  { key: "lon", city: "London", country: "United Kingdom", aliases: ["london city"], lat: 51.507, lon: -0.128, level: 2.4,
    areas: [["Covent Garden", -0.4, 0.4], ["Kensington", -5, -0.4], ["The City", 2.8, 0.6], ["King's Cross", -0.2, 2.9], ["Southwark", 1.3, -0.5]] },
  { key: "syd", city: "Sydney", country: "Australia", aliases: [], lat: -33.868, lon: 151.209, level: 1.9, beach: true,
    areas: [["CBD", 0, 0], ["The Rocks", -0.2, 1], ["Darling Harbour", -0.9, -0.1], ["Bondi", 6.8, -2.7]] },
  { key: "maa", city: "Chennai", country: "India", aliases: ["madras"], lat: 13.083, lon: 80.271, level: 0.7, beach: true,
    areas: [["T. Nagar", -4.7, -3.7], ["Egmore", -1.3, 0.3], ["Guindy", -6.8, -7.7], ["Marina Beach", 1.4, -1.4]] },
  { key: "mak", city: "Makkah", country: "Saudi Arabia", aliases: ["mecca", "makkah"], lat: 21.4225, lon: 39.8262, level: 1.5,
    areas: [["Haram", 0, 0], ["Aziziyah", 3.8, -2.2], ["Kudai", -0.4, -2.6]] },
];

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** The destination and, when an area was typed, that area. Null when the test data does not cover it. */
export function findDestination(text: string): { destination: Destination; area: string | null } | null {
  const q = fold(text).replace(/,.*$/, "");
  if (!q) return null;
  for (const d of DESTINATIONS) {
    if (fold(d.city) === q || d.aliases.some((a) => fold(a) === q) || fold(d.country) === q) {
      // An alias that is an area, such as Ubud, narrows the search to it.
      const area = d.areas.find((a) => fold(a[0]) === q)?.[0] ?? null;
      return { destination: d, area };
    }
    const area = d.areas.find((a) => fold(a[0]) === q || fold(a[0]).startsWith(q));
    if (area && q.length >= 3) return { destination: d, area: area[0] };
  }
  const prefix = DESTINATIONS.find((d) => q.length >= 3 && (fold(d.city).startsWith(q) || d.aliases.some((a) => fold(a).startsWith(q))));
  return prefix ? { destination: prefix, area: null } : null;
}

/** For the search box suggestions. */
export const DESTINATION_NAMES = DESTINATIONS.map((d) => `${d.city}, ${d.country}`);
