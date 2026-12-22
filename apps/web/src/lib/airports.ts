// Airports for the flight search boxes, with their time zone (flight times are shown in the airport's local time)
// and rough position (used only by the test flight data). A starter list: once the flight supplier is connected,
// airport search should come from its API so every airport is covered. Visitors can also type any 3-letter code.
export type Airport = { code: string; city: string; country: string; tz: string; lat: number; lon: number };

const MY = "Asia/Kuala_Lumpur";

export const AIRPORTS: readonly Airport[] = [
  // Malaysia
  { code: "KUL", city: "Kuala Lumpur", country: "Malaysia", tz: MY, lat: 2.75, lon: 101.71 },
  { code: "SZB", city: "Subang", country: "Malaysia", tz: MY, lat: 3.13, lon: 101.55 },
  { code: "PEN", city: "Penang", country: "Malaysia", tz: MY, lat: 5.3, lon: 100.28 },
  { code: "LGK", city: "Langkawi", country: "Malaysia", tz: MY, lat: 6.33, lon: 99.73 },
  { code: "BKI", city: "Kota Kinabalu", country: "Malaysia", tz: MY, lat: 5.94, lon: 116.05 },
  { code: "KCH", city: "Kuching", country: "Malaysia", tz: MY, lat: 1.48, lon: 110.35 },
  { code: "JHB", city: "Johor Bahru", country: "Malaysia", tz: MY, lat: 1.64, lon: 103.67 },
  { code: "MYY", city: "Miri", country: "Malaysia", tz: MY, lat: 4.32, lon: 113.99 },
  { code: "SDK", city: "Sandakan", country: "Malaysia", tz: MY, lat: 5.9, lon: 118.06 },
  { code: "TWU", city: "Tawau", country: "Malaysia", tz: MY, lat: 4.32, lon: 118.13 },
  { code: "SBW", city: "Sibu", country: "Malaysia", tz: MY, lat: 2.26, lon: 111.98 },
  { code: "KBR", city: "Kota Bharu", country: "Malaysia", tz: MY, lat: 6.17, lon: 102.29 },
  { code: "TGG", city: "Kuala Terengganu", country: "Malaysia", tz: MY, lat: 5.38, lon: 103.1 },
  { code: "IPH", city: "Ipoh", country: "Malaysia", tz: MY, lat: 4.57, lon: 101.09 },
  { code: "AOR", city: "Alor Setar", country: "Malaysia", tz: MY, lat: 6.19, lon: 100.4 },
  { code: "KUA", city: "Kuantan", country: "Malaysia", tz: MY, lat: 3.78, lon: 103.21 },
  { code: "MKZ", city: "Melaka", country: "Malaysia", tz: MY, lat: 2.26, lon: 102.25 },
  // Asia
  { code: "SIN", city: "Singapore", country: "Singapore", tz: "Asia/Singapore", lat: 1.36, lon: 103.99 },
  { code: "BKK", city: "Bangkok", country: "Thailand", tz: "Asia/Bangkok", lat: 13.69, lon: 100.75 },
  { code: "DMK", city: "Bangkok Don Mueang", country: "Thailand", tz: "Asia/Bangkok", lat: 13.91, lon: 100.61 },
  { code: "HKT", city: "Phuket", country: "Thailand", tz: "Asia/Bangkok", lat: 8.11, lon: 98.32 },
  { code: "CNX", city: "Chiang Mai", country: "Thailand", tz: "Asia/Bangkok", lat: 18.77, lon: 98.96 },
  { code: "CGK", city: "Jakarta", country: "Indonesia", tz: "Asia/Jakarta", lat: -6.13, lon: 106.66 },
  { code: "DPS", city: "Bali (Denpasar)", country: "Indonesia", tz: "Asia/Makassar", lat: -8.75, lon: 115.17 },
  { code: "MNL", city: "Manila", country: "Philippines", tz: "Asia/Manila", lat: 14.51, lon: 121.02 },
  { code: "SGN", city: "Ho Chi Minh City", country: "Vietnam", tz: "Asia/Ho_Chi_Minh", lat: 10.82, lon: 106.65 },
  { code: "HAN", city: "Hanoi", country: "Vietnam", tz: "Asia/Ho_Chi_Minh", lat: 21.22, lon: 105.81 },
  { code: "PNH", city: "Phnom Penh", country: "Cambodia", tz: "Asia/Phnom_Penh", lat: 11.55, lon: 104.84 },
  { code: "HKG", city: "Hong Kong", country: "Hong Kong", tz: "Asia/Hong_Kong", lat: 22.31, lon: 113.92 },
  { code: "TPE", city: "Taipei", country: "Taiwan", tz: "Asia/Taipei", lat: 25.08, lon: 121.23 },
  { code: "PVG", city: "Shanghai", country: "China", tz: "Asia/Shanghai", lat: 31.14, lon: 121.81 },
  { code: "PEK", city: "Beijing", country: "China", tz: "Asia/Shanghai", lat: 40.08, lon: 116.58 },
  { code: "CAN", city: "Guangzhou", country: "China", tz: "Asia/Shanghai", lat: 23.39, lon: 113.3 },
  { code: "ICN", city: "Seoul", country: "South Korea", tz: "Asia/Seoul", lat: 37.46, lon: 126.44 },
  { code: "NRT", city: "Tokyo Narita", country: "Japan", tz: "Asia/Tokyo", lat: 35.77, lon: 140.39 },
  { code: "HND", city: "Tokyo Haneda", country: "Japan", tz: "Asia/Tokyo", lat: 35.55, lon: 139.78 },
  { code: "KIX", city: "Osaka", country: "Japan", tz: "Asia/Tokyo", lat: 34.43, lon: 135.24 },
  { code: "DEL", city: "Delhi", country: "India", tz: "Asia/Kolkata", lat: 28.56, lon: 77.1 },
  { code: "BOM", city: "Mumbai", country: "India", tz: "Asia/Kolkata", lat: 19.09, lon: 72.87 },
  { code: "MAA", city: "Chennai", country: "India", tz: "Asia/Kolkata", lat: 12.99, lon: 80.17 },
  { code: "BLR", city: "Bengaluru", country: "India", tz: "Asia/Kolkata", lat: 13.2, lon: 77.71 },
  { code: "TRZ", city: "Tiruchirappalli", country: "India", tz: "Asia/Kolkata", lat: 10.77, lon: 78.71 },
  { code: "COK", city: "Kochi", country: "India", tz: "Asia/Kolkata", lat: 10.15, lon: 76.4 },
  { code: "CMB", city: "Colombo", country: "Sri Lanka", tz: "Asia/Colombo", lat: 7.18, lon: 79.88 },
  { code: "DAC", city: "Dhaka", country: "Bangladesh", tz: "Asia/Dhaka", lat: 23.84, lon: 90.4 },
  { code: "KTM", city: "Kathmandu", country: "Nepal", tz: "Asia/Kathmandu", lat: 27.7, lon: 85.36 },
  { code: "MLE", city: "Malé", country: "Maldives", tz: "Indian/Maldives", lat: 4.19, lon: 73.53 },
  // Middle East
  { code: "DXB", city: "Dubai", country: "United Arab Emirates", tz: "Asia/Dubai", lat: 25.25, lon: 55.36 },
  { code: "DOH", city: "Doha", country: "Qatar", tz: "Asia/Qatar", lat: 25.27, lon: 51.61 },
  { code: "JED", city: "Jeddah", country: "Saudi Arabia", tz: "Asia/Riyadh", lat: 21.68, lon: 39.16 },
  { code: "MED", city: "Madinah", country: "Saudi Arabia", tz: "Asia/Riyadh", lat: 24.55, lon: 39.71 },
  { code: "IST", city: "Istanbul", country: "Türkiye", tz: "Europe/Istanbul", lat: 41.26, lon: 28.74 },
  // Europe, Oceania and beyond
  { code: "LHR", city: "London Heathrow", country: "United Kingdom", tz: "Europe/London", lat: 51.47, lon: -0.45 },
  { code: "CDG", city: "Paris", country: "France", tz: "Europe/Paris", lat: 49.01, lon: 2.55 },
  { code: "FRA", city: "Frankfurt", country: "Germany", tz: "Europe/Berlin", lat: 50.04, lon: 8.56 },
  { code: "AMS", city: "Amsterdam", country: "Netherlands", tz: "Europe/Amsterdam", lat: 52.31, lon: 4.76 },
  { code: "ZRH", city: "Zurich", country: "Switzerland", tz: "Europe/Zurich", lat: 47.46, lon: 8.55 },
  { code: "SYD", city: "Sydney", country: "Australia", tz: "Australia/Sydney", lat: -33.94, lon: 151.18 },
  { code: "MEL", city: "Melbourne", country: "Australia", tz: "Australia/Melbourne", lat: -37.67, lon: 144.84 },
  { code: "PER", city: "Perth", country: "Australia", tz: "Australia/Perth", lat: -31.94, lon: 115.97 },
  { code: "AKL", city: "Auckland", country: "New Zealand", tz: "Pacific/Auckland", lat: -37.01, lon: 174.79 },
  { code: "LAX", city: "Los Angeles", country: "United States", tz: "America/Los_Angeles", lat: 33.94, lon: -118.41 },
  { code: "JFK", city: "New York", country: "United States", tz: "America/New_York", lat: 40.64, lon: -73.78 },
];

export function airportLabel(a: Airport): string {
  return `${a.city} (${a.code})`;
}

export function findAirport(code: string): Airport | undefined {
  return AIRPORTS.find((a) => a.code === code);
}

/** "City (CODE)" for a known code, the code itself otherwise. */
export function airportName(code: string | undefined): string {
  if (!code) return "";
  const a = findAirport(code);
  return a ? airportLabel(a) : code;
}

/** Suggestions for what the visitor typed: an exact code first, then cities and countries that start with it, then the rest. */
export function searchAirports(query: string, limit = 8): Airport[] {
  const q = query.trim().toLowerCase().replace(/\s*\([a-z]{0,3}\)?$/, "");
  if (!q) return AIRPORTS.slice(0, limit);
  const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const scored: { a: Airport; score: number }[] = [];
  for (const a of AIRPORTS) {
    const city = fold(a.city);
    const country = fold(a.country);
    const score = a.code.toLowerCase() === q ? 0
      : city.startsWith(q) ? 1
      : city.split(/[\s()]+/).some((w) => w.startsWith(q)) ? 2
      : country.startsWith(q) ? 3
      : city.includes(q) || country.includes(q) ? 4
      : -1;
    if (score >= 0) scored.push({ a, score });
  }
  return scored.sort((x, y) => x.score - y.score).slice(0, limit).map((s) => s.a);
}
