/** Amounts are whole sen. 12550 becomes "RM 125.50". */
export function formatMoney(sen: number, currency = "MYR"): string {
  const n = (sen / 100).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency === "MYR" ? `RM ${n}` : `${currency} ${n}`;
}

/** "1,250.5" becomes 125050. Null when it is not a valid amount. Never goes through a float. */
export function parseMoney(value: string): number | null {
  const m = value.trim().replace(/,/g, "").match(/^(\d{1,9})(?:\.(\d{1,2}))?$/);
  return m ? Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) : null;
}
