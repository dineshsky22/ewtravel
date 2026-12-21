// The five search tabs: field rules shared by the search panel (browser) and the search page (server).
// Dates are plain "YYYY-MM-DD" strings in Malaysia time, so they never shift with the visitor's time zone.

import { englishT, type Locale, type T } from "./i18n";

export const SEARCH_TABS = [
  { key: "flights", label: "Flights" },
  { key: "hotels", label: "Hotels" },
  { key: "packages", label: "Packages" },
  { key: "activities", label: "Activities" },
  { key: "transport", label: "Transport" },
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
function futureDate(value: string | undefined, field: string, label: string, errors: Errors, today: string, t: T, required = true) {
  const v = clean(value, 10);
  if (!v) {
    if (required) errors[field] = t("Choose the {label}.", { label });
    return "";
  }
  if (!isDate(v)) errors[field] = t("Enter the {label} as a date.", { label });
  else if (v < today) errors[field] = t("The {label} cannot be in the past.", { label });
  else if (daysBetween(today, v) > MAX_DAYS_AHEAD) errors[field] = t("The {label} must be within {days} days.", { label, days: MAX_DAYS_AHEAD });
  return v;
}

function text(value: string | undefined, field: string, message: string, errors: Errors) {
  const v = clean(value);
  if (v.length < 2) errors[field] = message;
  return v;
}

function count(value: string | undefined, field: string, min: number, max: number, fallback: number, errors: Errors, t: T) {
  const n = int(value, fallback);
  if (n < min || n > max) errors[field] = t("Choose between {min} and {max}.", { min, max });
  return n;
}

/** "Kuala Lumpur (KUL)" or "kul" becomes "KUL". */
export function airportCode(value: string | undefined): string {
  const v = clean(value).toUpperCase();
  return v.match(/\(([A-Z]{3})\)$/)?.[1] ?? (/^[A-Z]{3}$/.test(v) ? v : "");
}

export type SearchResult = { values: Params; errors: Errors };

/** Checks one tab's fields. `values` is the cleaned search, ready to put back in the URL. */
export function checkSearch(tab: SearchTab, p: Params, today = todayMY(), t: T = englishT): SearchResult {
  const errors: Errors = {};
  switch (tab) {
    case "flights": {
      const trip = p.trip === "oneway" ? "oneway" : "return";
      const from = airportCode(p.from);
      const to = airportCode(p.to);
      if (!from) errors.from = t("Choose where you fly from.");
      if (!to) errors.to = t("Choose where you fly to.");
      else if (to === from) errors.to = t("Choose a different airport from where you fly from.");
      const depart = futureDate(p.depart, "depart", t("departure date"), errors, today, t);
      let ret = "";
      if (trip === "return") {
        ret = futureDate(p.return, "return", t("return date"), errors, today, t);
        if (ret && depart && !errors.return && ret < depart) errors.return = t("The return date must be on or after the departure date.");
      }
      const adults = count(p.adults, "adults", 1, 9, 1, errors, t);
      const children = count(p.children, "children", 0, 8, 0, errors, t);
      const infants = count(p.infants, "infants", 0, 9, 0, errors, t);
      if (!errors.infants && infants > adults) errors.infants = t("Each infant needs an adult on their lap.");
      if (!errors.adults && !errors.children && adults + children > 9) errors.children = t("Up to 9 passengers per booking, not counting infants.");
      const cabin = p.cabin && p.cabin in CABINS ? p.cabin : "economy";
      return {
        values: { trip, from, to, depart, ...(trip === "return" ? { return: ret } : {}), adults: `${adults}`, children: `${children}`, infants: `${infants}`, cabin },
        errors,
      };
    }
    case "hotels": {
      const destination = text(p.destination, "destination", t("Enter a city, area or hotel name."), errors);
      const checkin = futureDate(p.checkin, "checkin", t("check-in date"), errors, today, t);
      const checkout = clean(p.checkout, 10);
      if (!checkout) errors.checkout = t("Choose the check-out date.");
      else if (!isDate(checkout)) errors.checkout = t("Enter the check-out date as a date.");
      else if (checkin && !errors.checkin) {
        const nights = daysBetween(checkin, checkout);
        if (nights < 1) errors.checkout = t("Check-out must be at least one day after check-in.");
        else if (nights > 30) errors.checkout = t("Stays can be up to 30 nights. For longer stays, contact us.");
      }
      const rooms = count(p.rooms, "rooms", 1, 8, 1, errors, t);
      const adults = count(p.adults, "adults", 1, 16, 2, errors, t);
      const children = count(p.children, "children", 0, 8, 0, errors, t);
      if (!errors.rooms && !errors.adults && adults < rooms) errors.adults = t("Each room needs at least one adult.");
      return { values: { destination, checkin, checkout, rooms: `${rooms}`, adults: `${adults}`, children: `${children}` }, errors };
    }
    case "packages": {
      const destination = text(p.destination, "destination", t("Enter a country or city."), errors);
      const month = clean(p.month, 7);
      if (month && (!/^\d{4}-\d{2}$/.test(month) || month < today.slice(0, 7) || month > addDays(today, MAX_DAYS_AHEAD).slice(0, 7))) {
        errors.month = t("Choose a month within the next year.");
      }
      const travellers = count(p.travellers, "travellers", 1, 20, 2, errors, t);
      return { values: { destination, ...(month ? { month } : {}), travellers: `${travellers}` }, errors };
    }
    case "activities": {
      const destination = text(p.destination, "destination", t("Enter a city or attraction."), errors);
      const date = futureDate(p.date, "date", t("date"), errors, today, t, false);
      const participants = count(p.participants, "participants", 1, 20, 2, errors, t);
      return { values: { destination, ...(date ? { date } : {}), participants: `${participants}` }, errors };
    }
    case "transport": {
      const pickup = text(p.pickup, "pickup", t("Enter the pick-up place, for example KLIA Terminal 1."), errors);
      const dropoff = text(p.dropoff, "dropoff", t("Enter the drop-off place, for example a hotel or address."), errors);
      if (!errors.pickup && !errors.dropoff && pickup.toLowerCase() === dropoff.toLowerCase()) errors.dropoff = t("Pick-up and drop-off must be different.");
      const date = futureDate(p.date, "date", t("pick-up date"), errors, today, t);
      const time = clean(p.time, 5);
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.time = t("Choose the pick-up time.");
      const passengers = count(p.passengers, "passengers", 1, 40, 2, errors, t);
      return { values: { pickup, dropoff, date, time, passengers: `${passengers}` }, errors };
    }
  }
}

/** One line for the search page, for example "KUL to BKK, 3 Jan 2027 to 7 Jan 2027, 2 adults". */
export function describeSearch(tab: SearchTab, v: Params, t: T = englishT, locale: Locale = "en"): string {
  const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale === "ms" ? "ms-MY" : "en-MY", { ...options, timeZone: "UTC" });
  const d = (iso?: string) => (iso ? format(iso, { day: "numeric", month: "short", year: "numeric" }) : "");
  const n = (value: string | undefined, one: string, many: string) => `${value} ${t(value === "1" ? one : many)}`;
  const to = t("to");
  const parts = (() => {
    switch (tab) {
      case "flights":
        return [
          `${v.from} ${to} ${v.to}`,
          v.trip === "return" ? `${d(v.depart)} ${to} ${d(v.return)}` : `${d(v.depart)}, ${t("one-way")}`,
          n(v.adults, "adult", "adults"),
          v.children !== "0" ? n(v.children, "child", "children") : "",
          v.infants !== "0" ? n(v.infants, "infant", "infants") : "",
          t(CABINS[v.cabin as keyof typeof CABINS] ?? "Economy"),
        ];
      case "hotels":
        return [
          v.destination, `${d(v.checkin)} ${to} ${d(v.checkout)}`, n(v.rooms, "room", "rooms"), n(v.adults, "adult", "adults"),
          v.children !== "0" ? n(v.children, "child", "children") : "",
        ];
      case "packages":
        return [v.destination, v.month ? format(`${v.month}-01`, { month: "long", year: "numeric" }) : t("any month"), n(v.travellers, "traveller", "travellers")];
      case "activities":
        return [v.destination, v.date ? d(v.date) : t("any date"), n(v.participants, "person", "people")];
      case "transport":
        return [`${v.pickup} ${to} ${v.dropoff}`, `${d(v.date)} ${v.time}`, n(v.passengers, "passenger", "passengers")];
    }
  })();
  return parts.filter(Boolean).join(", ");
}
