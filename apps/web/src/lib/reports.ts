// Sales reports for staff. Dates are Malaysia days, from and to both included.
import "server-only";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { bookingItems, bookings, promotions } from "@/db/schema";
import { BOOKING_STATUS, FULFILMENT_STATUS, PAYMENT_STATUS } from "@/lib/bookings/labels";
import type { FlightSnapshot } from "@/lib/flights/booking";
import { addDays } from "@/lib/search";

const MAX_ROWS = 20_000;

export async function flightRows(from: string, to: string) {
  const rows = await getDb().select({
    reference: bookings.reference,
    createdAt: bookings.createdAt,
    contactName: bookings.contactName,
    status: bookings.status,
    paymentStatus: bookings.paymentStatus,
    total: bookings.totalAmount,
    discount: bookings.discountAmount,
    currency: bookings.currency,
    promotion: promotions.code,
    ticketStatus: bookingItems.fulfilmentStatus,
    pnr: bookingItems.supplierReference,
    travellers: bookingItems.quantity,
    title: bookingItems.title,
    snapshot: bookingItems.snapshot,
  }).from(bookingItems)
    .innerJoin(bookings, eq(bookings.id, bookingItems.bookingId))
    .leftJoin(promotions, eq(promotions.id, bookings.promotionId))
    .where(and(
      eq(bookingItems.type, "flight"),
      gte(bookings.createdAt, sql`${`${from}T00:00:00+08:00`}::timestamptz`),
      lt(bookings.createdAt, sql`${`${addDays(to, 1)}T00:00:00+08:00`}::timestamptz`),
    ))
    .orderBy(bookings.createdAt).limit(MAX_ROWS);
  return rows.map(({ snapshot, ...r }) => {
    const s = snapshot as FlightSnapshot;
    return { ...r, airline: s.owner?.name ?? "", fare: s.fare?.name ?? "", route: s.slices?.map((x) => `${x.from}-${x.to}`).join(" ") ?? "" };
  });
}

/** Paid means money is held for it now: fully or partly paid, not refunded in full. */
const isSale = (r: { status: string; paymentStatus: string }) =>
  r.status !== "cancelled" && r.status !== "failed" && (r.paymentStatus === "paid" || r.paymentStatus === "deposit_paid" || r.paymentStatus === "partially_refunded");

export async function flightReport(from: string, to: string) {
  const rows = await flightRows(from, to);
  const sales = rows.filter(isSale);
  const group = (key: (r: (typeof rows)[number]) => string) => {
    const map = new Map<string, { name: string; bookings: number; travellers: number; value: number }>();
    for (const r of sales) {
      const k = key(r);
      const g = map.get(k) ?? { name: k, bookings: 0, travellers: 0, value: 0 };
      g.bookings++;
      g.travellers += r.travellers;
      g.value += r.total;
      map.set(k, g);
    }
    return [...map.values()].sort((a, b) => b.value - a.value);
  };
  return {
    rows,
    truncated: rows.length >= MAX_ROWS,
    totals: {
      bookings: rows.length,
      paid: sales.length,
      value: sales.reduce((s, r) => s + r.total, 0),
      discounts: sales.reduce((s, r) => s + r.discount, 0),
      ticketed: rows.filter((r) => r.ticketStatus === "issued").length,
      awaitingTickets: sales.filter((r) => r.ticketStatus === "requested" || r.ticketStatus === "pending").length,
      failed: rows.filter((r) => r.ticketStatus === "failed").length,
      cancelled: rows.filter((r) => r.status === "cancelled").length,
      unpaid: rows.filter((r) => r.paymentStatus === "unpaid" && r.status === "pending").length,
    },
    byAirline: group((r) => r.airline),
    byRoute: group((r) => r.route).slice(0, 10),
    byPromotion: group((r) => r.promotion ?? "").filter((g) => g.name),
  };
}

const cell = (v: unknown) => {
  const s = String(v ?? "");
  // Quotes for commas and line breaks; a leading = + - @ is neutralised so a spreadsheet does not run it.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export async function flightCsv(from: string, to: string): Promise<string> {
  const rows = await flightRows(from, to);
  const head = ["Booked", "Reference", "Customer", "Airline", "Route", "Fare", "Travellers", "Total (RM)", "Discount (RM)", "Promotion", "Booking", "Payment", "Ticket", "PNR"];
  const lines = rows.map((r) => [
    r.createdAt.toLocaleString("sv-SE", { timeZone: "Asia/Kuala_Lumpur" }), r.reference, r.contactName, r.airline, r.route, r.fare, r.travellers,
    (r.total / 100).toFixed(2), (r.discount / 100).toFixed(2), r.promotion ?? "", BOOKING_STATUS[r.status], PAYMENT_STATUS[r.paymentStatus],
    FULFILMENT_STATUS[r.ticketStatus], r.pnr ?? "",
  ].map(cell).join(","));
  return `\uFEFF${[head.join(","), ...lines].join("\r\n")}\r\n`;
}

export function reportRange(params: Record<string, string | string[] | undefined>, today: string) {
  const ok = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
  const from = ok(params.from) ? params.from : `${today.slice(0, 7)}-01`;
  const to = ok(params.to) && params.to >= from ? params.to : today;
  return { from, to: to > addDays(from, 366) ? addDays(from, 366) : to };
}
