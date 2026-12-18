// The five search tabs: field rules shared by the search panel (browser) and the search page (server).
// Dates are plain "YYYY-MM-DD" strings in Malaysia time, so they never shift with the visitor's time zone.

export const SEARCH_TABS = [
  { key: "flights", label: "Flights", blurb: "Return, one-way and multi-airline fares." },
  { key: "hotels", label: "Hotels", blurb: "Stays in Malaysia and around the world." },
  { key: "packages", label: "Packages", blurb: "Holidays with flights, stays and tours together." },
  { key: "activities", label: "Activities", blurb: "Tours, attractions and day trips." },
  { key: "transport", label: "Transport", blurb: "Airport transfers and private transport." },
] as const;

export type SearchTab = (typeof SEARCH_TABS)[number]["key"];
export type Params = Record<string, string | undefined>;
export type Errors = Partial<Record<string, string>>;

export const CABINS = { economy: "Economy", premium: "Premium economy", business: "Business", first: "First" } as const;
export const MAX_DAYS_AHEAD = 365;

export function isSearchTab(value: string): value is SearchTab {
  return SEARCH_TABS.some((t) => t.key === value);
}

/** Today in Malaysia, as YYYY-MM-DD. */
export function todayMY(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(now);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

function isDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
}

function int(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? n : fallback;
}

function clean(value: string | undefined, max = 100): string {
  return (value ?? "").trim().replace(/\s+/g, " ").slice(0, max);
}

/** A date that is today or later and within the booking window. */
function futureDate(value: string | undefined, field: string, label: string, errors: Errors, today: string, required = true) {
  const v = clean(value, 10);
  if (!v) {
    if (required) errors[field] = `Choose the ${label}.`;
    return "";
  }
  if (!isDate(v)) errors[field] = `Enter the ${label} as a date.`;
  else if (v < today) errors[field] = `The ${label} cannot be in the past.`;
  else if (daysBetween(today, v) > MAX_DAYS_AHEAD) errors[field] = `The ${label} must be within ${MAX_DAYS_AHEAD} days.`;
  return v;
}

function text(value: string | undefined, field: string, message: string, errors: Errors) {
  const v = clean(value);
  if (v.length < 2) errors[field] = message;
  return v;
}

function count(value: string | undefined, field: string, min: number, max: number, fallback: number, errors: Errors) {
  const n = int(value, fallback);
  if (n < min || n > max) errors[field] = `Choose between ${min} and ${max}.`;
  return n;
}

/** "Kuala Lumpur (KUL)" or "kul" becomes "KUL". */
export function airportCode(value: string | undefined): string {
  const v = clean(value).toUpperCase();
  return v.match(/\(([A-Z]{3})\)$/)?.[1] ?? (/^[A-Z]{3}$/.test(v) ? v : "");
}

export type SearchResult = { values: Params; errors: Errors };

/** Checks one tab's fields. `values` is the cleaned search, ready to put back in the URL. */
export function checkSearch(tab: SearchTab, p: Params, today = todayMY()): SearchResult {
  const errors: Errors = {};
  switch (tab) {
    case "flights": {
      const trip = p.trip === "oneway" ? "oneway" : "return";
      const from = airportCode(p.from);
      const to = airportCode(p.to);
      if (!from) errors.from = "Choose where you fly from.";
      if (!to) errors.to = "Choose where you fly to.";
      else if (to === from) errors.to = "Choose a different airport from where you fly from.";
      const depart = futureDate(p.depart, "depart", "departure date", errors, today);
      let ret = "";
      if (trip === "return") {
        ret = futureDate(p.return, "return", "return date", errors, today);
        if (ret && depart && !errors.return && ret < depart) errors.return = "The return date must be on or after the departure date.";
      }
      const adults = count(p.adults, "adults", 1, 9, 1, errors);
      const children = count(p.children, "children", 0, 8, 0, errors);
      const infants = count(p.infants, "infants", 0, 9, 0, errors);
      if (!errors.infants && infants > adults) errors.infants = "Each infant needs an adult on their lap.";
      if (!errors.adults && !errors.children && adults + children > 9) errors.children = "Up to 9 passengers per booking, not counting infants.";
      const cabin = p.cabin && p.cabin in CABINS ? p.cabin : "economy";
      return {
        values: { trip, from, to, depart, ...(trip === "return" ? { return: ret } : {}), adults: `${adults}`, children: `${children}`, infants: `${infants}`, cabin },
        errors,
      };
    }
    case "hotels": {
      const destination = text(p.destination, "destination", "Enter a city, area or hotel name.", errors);
      const checkin = futureDate(p.checkin, "checkin", "check-in date", errors, today);
      const checkout = clean(p.checkout, 10);
      if (!checkout) errors.checkout = "Choose the check-out date.";
      else if (!isDate(checkout)) errors.checkout = "Enter the check-out date as a date.";
      else if (checkin && !errors.checkin) {
        const nights = daysBetween(checkin, checkout);
        if (nights < 1) errors.checkout = "Check-out must be at least one day after check-in.";
        else if (nights > 30) errors.checkout = "Stays can be up to 30 nights. For longer stays, contact us.";
      }
      const rooms = count(p.rooms, "rooms", 1, 8, 1, errors);
      const adults = count(p.adults, "adults", 1, 16, 2, errors);
      const children = count(p.children, "children", 0, 8, 0, errors);
      if (!errors.rooms && !errors.adults && adults < rooms) errors.adults = "Each room needs at least one adult.";
      return { values: { destination, checkin, checkout, rooms: `${rooms}`, adults: `${adults}`, children: `${children}` }, errors };
    }
    case "packages": {
      const destination = text(p.destination, "destination", "Enter a country or city.", errors);
      const month = clean(p.month, 7);
      if (month && (!/^\d{4}-\d{2}$/.test(month) || month < today.slice(0, 7) || month > addDays(today, MAX_DAYS_AHEAD).slice(0, 7))) {
        errors.month = "Choose a month within the next year.";
      }
      const travellers = count(p.travellers, "travellers", 1, 20, 2, errors);
      return { values: { destination, ...(month ? { month } : {}), travellers: `${travellers}` }, errors };
    }
    case "activities": {
      const destination = text(p.destination, "destination", "Enter a city or attraction.", errors);
      const date = futureDate(p.date, "date", "date", errors, today, false);
      const participants = count(p.participants, "participants", 1, 20, 2, errors);
      return { values: { destination, ...(date ? { date } : {}), participants: `${participants}` }, errors };
    }
    case "transport": {
      const pickup = text(p.pickup, "pickup", "Enter the pick-up place, for example KLIA Terminal 1.", errors);
      const dropoff = text(p.dropoff, "dropoff", "Enter the drop-off place, for example a hotel or address.", errors);
      if (!errors.pickup && !errors.dropoff && pickup.toLowerCase() === dropoff.toLowerCase()) errors.dropoff = "Pick-up and drop-off must be different.";
      const date = futureDate(p.date, "date", "pick-up date", errors, today);
      const time = clean(p.time, 5);
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.time = "Choose the pick-up time.";
      const passengers = count(p.passengers, "passengers", 1, 40, 2, errors);
      return { values: { pickup, dropoff, date, time, passengers: `${passengers}` }, errors };
    }
  }
}

/** Plain-English line for the search page, for example "KUL to BKK, 3 Jan to 7 Jan, 2 adults". */
export function describeSearch(tab: SearchTab, v: Params): string {
  const d = (s?: string) => (s ? new Date(`${s}T00:00:00Z`).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");
  const n = (value: string | undefined, one: string, many: string) => `${value} ${value === "1" ? one : many}`;
  switch (tab) {
    case "flights": {
      const people = [n(v.adults, "adult", "adults"), v.children !== "0" ? n(v.children, "child", "children") : "", v.infants !== "0" ? n(v.infants, "infant", "infants") : ""].filter(Boolean).join(", ");
      const dates = v.trip === "return" ? `${d(v.depart)} to ${d(v.return)}` : `${d(v.depart)}, one-way`;
      return `${v.from} to ${v.to}, ${dates}, ${people}, ${CABINS[v.cabin as keyof typeof CABINS] ?? "Economy"}`;
    }
    case "hotels":
      return `${v.destination}, ${d(v.checkin)} to ${d(v.checkout)}, ${n(v.rooms, "room", "rooms")}, ${n(v.adults, "adult", "adults")}${v.children !== "0" ? `, ${n(v.children, "child", "children")}` : ""}`;
    case "packages":
      return `${v.destination}${v.month ? `, ${new Date(`${v.month}-01T00:00:00Z`).toLocaleDateString("en-MY", { month: "long", year: "numeric", timeZone: "UTC" })}` : ", any month"}, ${n(v.travellers, "traveller", "travellers")}`;
    case "activities":
      return `${v.destination}${v.date ? `, ${d(v.date)}` : ", any date"}, ${n(v.participants, "person", "people")}`;
    case "transport":
      return `${v.pickup} to ${v.dropoff}, ${d(v.date)} at ${v.time}, ${n(v.passengers, "passenger", "passengers")}`;
  }
}
