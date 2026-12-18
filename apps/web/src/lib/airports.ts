// Suggestions for the flight search boxes. A short starter list: once the flight supplier is connected,
// airport search should come from its API so every airport is covered. Visitors can also type any 3-letter code.
export type Airport = { code: string; city: string; country: string };

export const AIRPORTS: readonly Airport[] = [
  // Malaysia
  { code: "KUL", city: "Kuala Lumpur", country: "Malaysia" },
  { code: "SZB", city: "Subang", country: "Malaysia" },
  { code: "PEN", city: "Penang", country: "Malaysia" },
  { code: "LGK", city: "Langkawi", country: "Malaysia" },
  { code: "BKI", city: "Kota Kinabalu", country: "Malaysia" },
  { code: "KCH", city: "Kuching", country: "Malaysia" },
  { code: "JHB", city: "Johor Bahru", country: "Malaysia" },
  { code: "MYY", city: "Miri", country: "Malaysia" },
  { code: "SDK", city: "Sandakan", country: "Malaysia" },
  { code: "TWU", city: "Tawau", country: "Malaysia" },
  { code: "SBW", city: "Sibu", country: "Malaysia" },
  { code: "KBR", city: "Kota Bharu", country: "Malaysia" },
  { code: "TGG", city: "Kuala Terengganu", country: "Malaysia" },
  { code: "IPH", city: "Ipoh", country: "Malaysia" },
  { code: "AOR", city: "Alor Setar", country: "Malaysia" },
  { code: "KUA", city: "Kuantan", country: "Malaysia" },
  { code: "MKZ", city: "Melaka", country: "Malaysia" },
  // Asia
  { code: "SIN", city: "Singapore", country: "Singapore" },
  { code: "BKK", city: "Bangkok", country: "Thailand" },
  { code: "DMK", city: "Bangkok Don Mueang", country: "Thailand" },
  { code: "HKT", city: "Phuket", country: "Thailand" },
  { code: "CNX", city: "Chiang Mai", country: "Thailand" },
  { code: "CGK", city: "Jakarta", country: "Indonesia" },
  { code: "DPS", city: "Bali (Denpasar)", country: "Indonesia" },
  { code: "MNL", city: "Manila", country: "Philippines" },
  { code: "SGN", city: "Ho Chi Minh City", country: "Vietnam" },
  { code: "HAN", city: "Hanoi", country: "Vietnam" },
  { code: "PNH", city: "Phnom Penh", country: "Cambodia" },
  { code: "HKG", city: "Hong Kong", country: "Hong Kong" },
  { code: "TPE", city: "Taipei", country: "Taiwan" },
  { code: "PVG", city: "Shanghai", country: "China" },
  { code: "PEK", city: "Beijing", country: "China" },
  { code: "CAN", city: "Guangzhou", country: "China" },
  { code: "ICN", city: "Seoul", country: "South Korea" },
  { code: "NRT", city: "Tokyo Narita", country: "Japan" },
  { code: "HND", city: "Tokyo Haneda", country: "Japan" },
  { code: "KIX", city: "Osaka", country: "Japan" },
  { code: "DEL", city: "Delhi", country: "India" },
  { code: "BOM", city: "Mumbai", country: "India" },
  { code: "MAA", city: "Chennai", country: "India" },
  { code: "BLR", city: "Bengaluru", country: "India" },
  { code: "TRZ", city: "Tiruchirappalli", country: "India" },
  { code: "COK", city: "Kochi", country: "India" },
  { code: "CMB", city: "Colombo", country: "Sri Lanka" },
  { code: "DAC", city: "Dhaka", country: "Bangladesh" },
  { code: "KTM", city: "Kathmandu", country: "Nepal" },
  { code: "MLE", city: "Malé", country: "Maldives" },
  // Middle East
  { code: "DXB", city: "Dubai", country: "United Arab Emirates" },
  { code: "DOH", city: "Doha", country: "Qatar" },
  { code: "JED", city: "Jeddah", country: "Saudi Arabia" },
  { code: "MED", city: "Madinah", country: "Saudi Arabia" },
  { code: "IST", city: "Istanbul", country: "Türkiye" },
  // Europe, Oceania and beyond
  { code: "LHR", city: "London Heathrow", country: "United Kingdom" },
  { code: "CDG", city: "Paris", country: "France" },
  { code: "FRA", city: "Frankfurt", country: "Germany" },
  { code: "AMS", city: "Amsterdam", country: "Netherlands" },
  { code: "ZRH", city: "Zurich", country: "Switzerland" },
  { code: "SYD", city: "Sydney", country: "Australia" },
  { code: "MEL", city: "Melbourne", country: "Australia" },
  { code: "PER", city: "Perth", country: "Australia" },
  { code: "AKL", city: "Auckland", country: "New Zealand" },
  { code: "LAX", city: "Los Angeles", country: "United States" },
  { code: "JFK", city: "New York", country: "United States" },
];

export function airportLabel(a: Airport): string {
  return `${a.city} (${a.code})`;
}

export function findAirport(code: string): Airport | undefined {
  return AIRPORTS.find((a) => a.code === code);
}
