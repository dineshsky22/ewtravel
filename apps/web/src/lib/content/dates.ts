// Date and time boxes in the admin are always Malaysia time (UTC+8, no daylight saving), wherever the staff member is.
const OFFSET_MS = 8 * 60 * 60 * 1000;

/** "2026-12-21T09:00" in Malaysia time becomes a moment. Null when empty or not a real date. */
export function fromInputMY(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00+08:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toInputMY(date: Date | null): string {
  return date ? new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 16) : "";
}
