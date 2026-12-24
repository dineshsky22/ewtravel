// Dates are plain "YYYY-MM-DD" strings, in Malaysia time, as the API expects.
const pad = (n: number) => String(n).padStart(2, "0");

export function todayMY(): string {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parts(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  return { day: DAYS[d.getUTCDay()]!, date: d.getUTCDate(), month: MONTHS[d.getUTCMonth()]! };
}

export const pretty = (date: string) => { const p = parts(date); return `${p.day}, ${p.date} ${p.month}`; };
export const time = (local: string) => local.slice(11, 16);
export const duration = (min: number) => `${Math.floor(min / 60)}h ${pad(min % 60)}m`;
export const nights = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export function greeting(): string {
  const h = new Date(Date.now() + 8 * 3600 * 1000).getUTCHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
