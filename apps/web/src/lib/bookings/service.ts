// The shared booking engine. Flights, hotels, packages, activities and transport all book through here,
// online or by staff, so every booking gets the same reference, statuses, emails and history.
import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull, min, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { bookingCases, bookingItems, bookings, products, productTranslations, suppliers, travellers, users } from "@/db/schema";
import { audit } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth/service";
import { sendMail, siteUrl, type Mail } from "@/lib/mailer";
import { formatMoney } from "@/lib/money";
import type { RequestInfo } from "@/lib/request-info";
import { connectionFor } from "@/lib/suppliers";
import { BOOKING_STATUS, CASE_KIND, dateMY, NEXT_STATUS, type BookingStatus } from "./labels";
import { newBookingReference, newCaseNumber } from "./reference";
import type { PackageDetails } from "@/lib/packages";

/** What was sold, kept as it was on the day of booking. */
export type Snapshot = {
  title: string;
  unitAmount: number;
  unit?: string;
  startsOn: string;
  inclusions: string[];
  cancellationPolicy: string;
  /** Packages with price types: how many of each, at the price on the day. */
  lines?: { key: string; label: string; amount: number; quantity: number }[];
};
export type ProductDetails = PackageDetails & {
  unit?: string;
  inclusions?: string[];
  cancellationPolicy?: string;
  affiliateUrl?: string;
  /** Percent of the total the customer may pay first. Without it, the customer pays in full. */
  depositPercent?: number;
  /** The balance is due this many days before the start date. */
  balanceDaysBefore?: number;
};

/**
 * The deposit and the balance date, or nulls when a deposit is not offered: the product has none,
 * or the balance date has already passed. Whole sen, rounded to the nearest sen.
 */
export function depositFor(details: ProductDetails, total: number, startsOn: string, today: string) {
  const percent = details.depositPercent;
  if (!percent || percent <= 0 || percent >= 100 || total <= 0) return { depositAmount: null, balanceDueOn: null };
  const due = new Date(`${startsOn}T00:00:00Z`);
  due.setUTCDate(due.getUTCDate() - (details.balanceDaysBefore ?? 30));
  const balanceDueOn = due.toISOString().slice(0, 10);
  if (balanceDueOn <= today) return { depositAmount: null, balanceDueOn: null };
  return { depositAmount: Math.round((total * percent) / 100), balanceDueOn };
}

/** An email problem must not undo a saved booking, so it is logged instead. */
async function mail(message: Mail) {
  try {
    await sendMail(message);
  } catch (error) {
    console.error(`[mail] Could not send "${message.subject}":`, error instanceof Error ? error.message : error);
  }
}

/** Saves with a fresh random code, and tries again in the rare case that the code is taken. */
async function withUniqueCode<T>(make: () => string, save: (code: string) => Promise<T | undefined>): Promise<T> {
  for (let i = 0; i < 5; i++) {
    const saved = await save(make());
    if (saved) return saved;
  }
  throw new Error("Could not create a unique reference.");
}

const startOfDayMY = (date: string) => new Date(`${date}T00:00:00+08:00`);

// ---------- Create ----------

export type BookingInput = {
  productId: string;
  quantity: number;
  /** YYYY-MM-DD, Malaysia time. */
  startsOn: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  travellers: string[];
  note: string | null;
  /** For products with price types (packages): how many of each. Replaces `quantity`. */
  lines?: { key: string; quantity: number }[];
  /** The total the person saw. If the price is different now, they see the new one before anything is saved. */
  expectedTotal: number;
  submissionKey: string;
};
export type CreateResult =
  | { ok: true; reference: string }
  | { ok: false; error: "unavailable" | "sold_out" | "not_bookable" | "date" }
  | { ok: false; error: "price_changed"; total: number };

export async function createBooking(input: BookingInput, actor: AuthUser, by: "customer" | "staff", info: RequestInfo): Promise<CreateResult> {
  if (by === "staff" && !actor.permissions.has("bookings.manage")) throw new Error("Not allowed");
  const db = getDb();

  // The same form sent twice returns the first booking. The unique key covers two sent at the same instant.
  const findSame = async () => {
    const mine = by === "staff" ? eq(bookings.createdByStaffId, actor.id) : eq(bookings.customerId, actor.id);
    const [row] = await db.select({ reference: bookings.reference }).from(bookings).where(and(eq(bookings.submissionKey, input.submissionKey), mine));
    return row?.reference;
  };
  const earlier = await findSame();
  if (earlier) return { ok: true, reference: earlier };

  const [found] = await db
    .select({ product: products, supplier: suppliers, title: productTranslations.title })
    .from(products)
    .innerJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, "en")))
    .leftJoin(suppliers, eq(suppliers.id, products.supplierId))
    .where(and(eq(products.id, input.productId), eq(products.status, "published")));
  if (!found) return { ok: false, error: "unavailable" };
  const { product, supplier, title } = found;
  // Quote and enquiry products need a person first, so only staff can book them.
  if (by === "customer" && product.bookingMode !== "book_now") return { ok: false, error: "not_bookable" };

  const details = product.details as ProductDetails;
  if (details.departures?.length && !details.departures.includes(input.startsOn)) return { ok: false, error: "date" };
  // Price types (packages): the total is the sum of each type, at today's price.
  const types = details.priceTypes ?? [];
  let lines: Snapshot["lines"];
  if (types.length) {
    const chosen = (input.lines ?? []).filter((l) => l.quantity > 0);
    if (!chosen.length || chosen.some((l) => !types.some((t) => t.key === l.key))) return { ok: false, error: "unavailable" };
    lines = chosen.map((l) => { const t = types.find((x) => x.key === l.key)!; return { key: t.key, label: t.label, amount: t.amount, quantity: l.quantity }; });
  }
  const quantity = lines ? lines.reduce((s, l) => s + l.quantity, 0) : input.quantity;
  const price = await connectionFor(supplier).checkPrice({ product, supplier, quantity, startsOn: input.startsOn });
  if (!price.ok) return { ok: false, error: price.reason };
  const total = lines ? lines.reduce((s, l) => s + l.amount * l.quantity, 0) : price.unitAmount * quantity;
  if (total !== input.expectedTotal) return { ok: false, error: "price_changed", total };

  // A staff booking joins the customer's account only if that email is confirmed. Otherwise anyone who signed up
  // with someone else's email would see their trip. linkBookingsByEmail() joins them once the email is confirmed.
  const customerId = by === "customer" ? actor.id : await confirmedCustomerId(input.contactEmail);
  const snapshot: Snapshot = {
    title,
    unitAmount: lines ? Math.round(total / quantity) : price.unitAmount,
    unit: details.unit,
    ...(lines ? { lines } : {}),
    startsOn: input.startsOn,
    inclusions: details.inclusions ?? [],
    cancellationPolicy: details.cancellationPolicy ?? "",
  };
  const source = by === "staff" ? "staff" : "web";
  const deposit = depositFor(details, total, input.startsOn, new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" }));

  const saved = await withUniqueCode(newBookingReference, (reference) => db.transaction(async (tx) => {
    const [booking] = await tx.insert(bookings).values({
      reference,
      submissionKey: input.submissionKey,
      customerId,
      createdByStaffId: by === "staff" ? actor.id : null,
      source,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      contactPhone: input.contactPhone,
      customerNote: input.note,
      status: "pending",
      currency: product.currency,
      totalAmount: total,
      ...deposit,
      priceCheckedAt: new Date(),
    }).onConflictDoNothing().returning({ id: bookings.id, reference: bookings.reference });
    if (!booking) {
      const [same] = await tx.select({ id: bookings.id }).from(bookings).where(eq(bookings.submissionKey, input.submissionKey));
      return same ? { id: null, reference: "" } : undefined;
    }
    await tx.insert(bookingItems).values({
      bookingId: booking.id,
      type: product.type,
      productId: product.id,
      supplierId: product.supplierId,
      title,
      startsAt: startOfDayMY(input.startsOn),
      quantity,
      amount: total,
      snapshot,
    });
    if (input.travellers.length) await tx.insert(travellers).values(input.travellers.map((fullName) => ({ bookingId: booking.id, fullName })));
    return booking;
  }));
  if (!saved.id) {
    const same = await findSame();
    return same ? { ok: true, reference: same } : { ok: false, error: "unavailable" };
  }

  await audit({
    actorId: actor.id, action: "booking.created", entityType: "booking", entityId: saved.id,
    after: { reference: saved.reference, total, source }, ip: info.ip,
  });
  await mail({
    to: input.contactEmail,
    subject: `We received your booking ${saved.reference}`,
    text: [
      `Hello ${input.contactName},`,
      "",
      "We received your booking.",
      "",
      `Reference: ${saved.reference}`,
      title,
      `Date: ${dateMY(startOfDayMY(input.startsOn))}`,
      ...(lines ? lines.map((l) => `${l.label}: ${l.quantity} × ${formatMoney(l.amount, product.currency)}`) : [`Quantity: ${quantity}`]),
      `Total: ${formatMoney(total, product.currency)}`,
      ...(deposit.depositAmount ? [`You can pay a deposit of ${formatMoney(deposit.depositAmount, product.currency)} now and the balance by ${deposit.balanceDueOn}.`] : []),
      "",
      "It is not confirmed yet. We will email you when it is.",
      "",
      `See it in My Bookings: ${siteUrl()}/account/bookings/${saved.reference}`,
      ...(customerId ? [] : ["To see it there, sign up with this email address and confirm it."]),
    ].join("\n"),
  });
  return { ok: true, reference: saved.reference };
}

async function confirmedCustomerId(email: string): Promise<string | null> {
  const [user] = await getDb().select({ id: users.id }).from(users)
    .where(and(sql`lower(${users.email}) = ${email.toLowerCase()}`, eq(users.kind, "customer"), isNotNull(users.emailVerifiedAt)));
  return user?.id ?? null;
}

/** Called when a customer proves their email: bookings staff made for that address now show in My Bookings. */
export async function linkBookingsByEmail(userId: string) {
  const db = getDb();
  const [user] = await db.select({ email: users.email, kind: users.kind, confirmed: users.emailVerifiedAt }).from(users).where(eq(users.id, userId));
  if (!user?.confirmed || user.kind !== "customer") return;
  await db.update(bookings).set({ customerId: userId })
    .where(and(isNull(bookings.customerId), sql`lower(${bookings.contactEmail}) = ${user.email.toLowerCase()}`));
}

// ---------- Read ----------

const listColumns = {
  id: bookings.id,
  reference: bookings.reference,
  status: bookings.status,
  paymentStatus: bookings.paymentStatus,
  source: bookings.source,
  contactName: bookings.contactName,
  totalAmount: bookings.totalAmount,
  currency: bookings.currency,
  createdAt: bookings.createdAt,
  title: sql<string>`coalesce(string_agg(${bookingItems.title}, ', '), '')`,
  startsAt: min(bookingItems.startsAt),
};

export async function listCustomerBookings(userId: string) {
  return getDb().select(listColumns).from(bookings).leftJoin(bookingItems, eq(bookingItems.bookingId, bookings.id))
    .where(eq(bookings.customerId, userId)).groupBy(bookings.id).orderBy(desc(bookings.createdAt)).limit(200);
}

export async function listAllBookings(filter: { q: string; status: string; page: number; pageSize: number }) {
  const like = `%${filter.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const where = and(
    filter.q ? sql`(${bookings.reference} ilike ${like} or ${bookings.contactName} ilike ${like} or ${bookings.contactEmail} ilike ${like})` : undefined,
    Object.hasOwn(BOOKING_STATUS, filter.status) ? eq(bookings.status, filter.status as BookingStatus) : undefined,
  );
  // One extra row tells the page whether there is a next one.
  const rows = await getDb().select(listColumns).from(bookings).leftJoin(bookingItems, eq(bookingItems.bookingId, bookings.id))
    .where(where).groupBy(bookings.id).orderBy(desc(bookings.createdAt))
    .limit(filter.pageSize + 1).offset((filter.page - 1) * filter.pageSize);
  return { rows: rows.slice(0, filter.pageSize), hasMore: rows.length > filter.pageSize };
}

export async function getBooking(reference: string) {
  const db = getDb();
  const [booking] = await db.select().from(bookings).where(eq(bookings.reference, reference.toUpperCase()));
  if (!booking) return null;
  const [items, people, cases] = await Promise.all([
    db.select().from(bookingItems).where(eq(bookingItems.bookingId, booking.id)).orderBy(bookingItems.createdAt),
    // Never the passport number: staff screens show it masked through getPassportEnds().
    db.select({
      id: travellers.id, fullName: travellers.fullName, type: travellers.type, title: travellers.title, givenNames: travellers.givenNames,
      surname: travellers.surname, dateOfBirth: travellers.dateOfBirth, nationality: travellers.nationality,
      passportExpiresOn: travellers.passportExpiresOn, ticketNumber: travellers.ticketNumber,
    }).from(travellers).where(eq(travellers.bookingId, booking.id)).orderBy(travellers.createdAt),
    db.select().from(bookingCases).where(eq(bookingCases.bookingId, booking.id)).orderBy(desc(bookingCases.createdAt)),
  ]);
  return { ...booking, items, travellers: people, cases };
}
export type BookingDetail = NonNullable<Awaited<ReturnType<typeof getBooking>>>;

/** The customer's own booking, or null. Someone else's reference looks the same as one that does not exist. */
export async function getCustomerBooking(userId: string, reference: string) {
  const booking = await getBooking(reference);
  return booking?.customerId === userId ? booking : null;
}

/** A voucher proves a confirmed trip, so it exists only once the booking is confirmed. Flights have an e-ticket instead. */
export const hasVoucher = (booking: { status: string; items?: { type: string }[] }) =>
  (booking.status === "confirmed" || booking.status === "completed") && !(booking.items?.length && booking.items.every((i) => i.type === "flight"));

/** Staff see only the last digits of each passport number. */
export async function getPassportEnds(bookingId: string): Promise<Record<string, string>> {
  const { decrypt, maskEnd } = await import("@/lib/crypto");
  const rows = await getDb().select({ id: travellers.id, enc: travellers.passportNumberEncrypted }).from(travellers).where(eq(travellers.bookingId, bookingId));
  return Object.fromEntries(rows.filter((r) => r.enc).map((r) => [r.id, maskEnd(decrypt(r.enc!))]));
}

// ---------- Status and supplier ----------

export type ChangeResult = { ok: true } | { ok: false; error: string };

/** Callers check the permission first: staff actions, a case approval, or the engine itself. */
export async function setBookingStatus(bookingId: string, to: BookingStatus, actorId: string | null, ip: string | null): Promise<ChangeResult> {
  const result = await getDb().transaction(async (tx) => {
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for("update");
    if (!booking) return { ok: false as const, error: "Booking not found." };
    if (!NEXT_STATUS[booking.status].includes(to)) {
      return { ok: false as const, error: `A booking that is "${BOOKING_STATUS[booking.status]}" cannot become "${BOOKING_STATUS[to]}".` };
    }
    if (to === "confirmed") {
      const items = await tx.select({ s: bookingItems.fulfilmentStatus }).from(bookingItems).where(eq(bookingItems.bookingId, bookingId));
      if (!items.length || items.some((i) => i.s !== "confirmed" && i.s !== "issued")) {
        return { ok: false as const, error: "Confirm every item with the supplier first." };
      }
    }
    await tx.update(bookings).set({ status: to }).where(eq(bookings.id, bookingId));
    if (to === "cancelled") await tx.update(bookingItems).set({ fulfilmentStatus: "cancelled" }).where(eq(bookingItems.bookingId, bookingId));
    return { ok: true as const, booking };
  });
  if (!result.ok) return result;

  const { booking } = result;
  if (to === "cancelled" || to === "failed") {
    // Nobody should pay for a trip that is off: an open payment page is closed at Stripe.
    const { closeOpenPayments } = await import("@/lib/payments/service");
    await closeOpenPayments(bookingId).catch((e) => console.error(`[payments] Could not close payment pages of ${booking.reference}:`, e));
  }
  await audit({
    actorId, action: "booking.status_changed", entityType: "booking", entityId: bookingId,
    before: { status: booking.status }, after: { status: to }, ip,
  });
  const link = `${siteUrl()}/account/bookings/${booking.reference}`;
  if (to === "confirmed") {
    const kinds = await getDb().select({ type: bookingItems.type }).from(bookingItems).where(eq(bookingItems.bookingId, bookingId));
    const flight = kinds.some((k) => k.type === "flight");
    await mail({
      to: booking.contactEmail,
      subject: flight ? `Your e-ticket for booking ${booking.reference}` : `Your booking ${booking.reference} is confirmed`,
      text: flight
        ? `Hello ${booking.contactName},\n\nThe airline has issued your tickets for booking ${booking.reference}.\n\nDownload your e-ticket from My Bookings: ${link}`
        : `Hello ${booking.contactName},\n\nYour booking ${booking.reference} is confirmed.\n\nDownload your voucher from My Bookings: ${link}`,
    });
  } else if (to === "cancelled") {
    await mail({
      to: booking.contactEmail,
      subject: `Your booking ${booking.reference} is cancelled`,
      text: `Hello ${booking.contactName},\n\nYour booking ${booking.reference} is cancelled.${booking.paymentStatus === "unpaid" ? "" : " We will email you about your refund."}\n\nDetails: ${link}`,
    });
  }
  return { ok: true };
}

/** Confirms the booking once its last item is confirmed. */
async function confirmIfReady(bookingId: string, actorId: string | null, ip: string | null) {
  const db = getDb();
  const [booking] = await db.select({ status: bookings.status }).from(bookings).where(eq(bookings.id, bookingId));
  const items = await db.select({ s: bookingItems.fulfilmentStatus }).from(bookingItems).where(eq(bookingItems.bookingId, bookingId));
  if (booking?.status === "pending" && items.length && items.every((i) => i.s === "confirmed" || i.s === "issued")) {
    await setBookingStatus(bookingId, "confirmed", actorId, ip);
  }
}

/**
 * Sends the booking to its suppliers. Staff press a button for this now; the payment webhook will call it too.
 * Each item is claimed first, so two calls at once cannot book the same thing twice.
 * If the supplier does not answer, the item stays "requested" for staff to check, because it may have been booked.
 */
export async function fulfilBooking(bookingId: string, actorId: string | null, ip: string | null): Promise<ChangeResult> {
  const db = getDb();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
  if (booking?.status !== "pending") return { ok: false, error: "Only a booking waiting for confirmation can be sent to the supplier." };
  const items = await db.update(bookingItems).set({ fulfilmentStatus: "requested" })
    .where(and(eq(bookingItems.bookingId, bookingId), eq(bookingItems.fulfilmentStatus, "pending"))).returning();
  if (!items.length) return { ok: false, error: "This booking was already sent to the supplier." };
  const people = await db.select({ fullName: travellers.fullName }).from(travellers).where(eq(travellers.bookingId, bookingId));

  let problem = "";
  for (const item of items) {
    const [supplier] = item.supplierId ? await db.select().from(suppliers).where(eq(suppliers.id, item.supplierId)) : [];
    try {
      // Flights are booked with the flight supplier from the fare the customer chose, not from a product.
      const answer = item.type === "flight" && !item.productId
        ? await (await import("@/lib/flights/booking")).orderFlight(booking, item)
        : item.type === "hotel" && !item.productId
        ? await (await import("@/lib/hotels/booking")).orderHotel(booking, item)
        : await connectionFor(supplier ?? null).fulfil({
        bookingReference: booking.reference,
        itemId: item.id,
        productId: item.productId,
        quantity: item.quantity,
        startsAt: item.startsAt,
        contactName: booking.contactName,
        travellers: people.map((p) => p.fullName),
        });
      await db.update(bookingItems).set({ fulfilmentStatus: answer.status, supplierReference: answer.supplierReference ?? null })
        .where(and(eq(bookingItems.id, item.id), eq(bookingItems.fulfilmentStatus, "requested")));
      await audit({ actorId, action: "booking.sent_to_supplier", entityType: "booking", entityId: bookingId, after: { item: item.id, ...answer }, ip });
      if (answer.status === "failed") problem = "The supplier could not book this. Check the item below.";
    } catch (error) {
      console.error(`[supplier] ${booking.reference}:`, error instanceof Error ? error.message : error);
      await audit({ actorId, action: "booking.supplier_no_answer", entityType: "booking", entityId: bookingId, after: { item: item.id }, ip });
      problem = "The supplier did not answer. Check with them before trying again, because the booking may exist.";
    }
  }
  await confirmIfReady(bookingId, actorId, ip);
  return problem ? { ok: false, error: problem } : { ok: true };
}

/** For manual suppliers: staff record what the supplier told them. */
export async function setItemFulfilment(
  itemId: string, to: "requested" | "confirmed" | "issued" | "failed", supplierReference: string | null, actor: AuthUser, ip: string | null,
): Promise<ChangeResult> {
  if (!actor.permissions.has("bookings.manage")) return { ok: false, error: "You cannot change bookings." };
  const db = getDb();
  const [item] = await db
    .select({ bookingId: bookingItems.bookingId, before: bookingItems.fulfilmentStatus, status: bookings.status, type: bookingItems.type })
    .from(bookingItems).innerJoin(bookings, eq(bookings.id, bookingItems.bookingId)).where(eq(bookingItems.id, itemId));
  if (!item) return { ok: false, error: "Item not found." };
  if (item.status !== "pending" && item.status !== "confirmed") return { ok: false, error: "This booking is closed." };
  if (item.status === "confirmed" && to !== "confirmed" && to !== "issued") {
    return { ok: false, error: "This booking is already confirmed. Cancel it instead." };
  }
  // A flight is ticketed only when the airline has given every traveller a ticket number, never by hand.
  if (item.type === "flight" && to === "issued") {
    const missing = await db.select({ id: travellers.id }).from(travellers)
      .where(and(eq(travellers.bookingId, item.bookingId), isNull(travellers.ticketNumber))).limit(1);
    if (missing.length) return { ok: false, error: "Every traveller needs a ticket number from the airline first. Use Check with the airline." };
  }
  await db.update(bookingItems).set({ fulfilmentStatus: to, supplierReference }).where(eq(bookingItems.id, itemId));
  await audit({
    actorId: actor.id, action: "booking.item_updated", entityType: "booking", entityId: item.bookingId,
    before: { status: item.before }, after: { status: to, supplierReference }, ip,
  });
  await confirmIfReady(item.bookingId, actor.id, ip);
  return { ok: true };
}

// ---------- Cancellation and change requests ----------

type CaseResult = { ok: true; caseNumber: string } | { ok: false; error: string };

export async function openCase(user: AuthUser, reference: string, kind: "cancellation" | "change", message: string, info: RequestInfo): Promise<CaseResult> {
  const booking = await getCustomerBooking(user.id, reference);
  if (!booking) return { ok: false, error: "Booking not found." };
  if (booking.status !== "pending" && booking.status !== "confirmed") return { ok: false, error: "This booking can no longer be changed." };
  const db = getDb();
  const saved = await withUniqueCode<{ caseNumber: string; isNew: boolean }>(newCaseNumber, async (caseNumber) => {
    // Conflicts are either a taken number (try again) or an active request of the same kind (one at a time).
    const [row] = await db.insert(bookingCases).values({ caseNumber, bookingId: booking.id, kind, message, requestedById: user.id })
      .onConflictDoNothing().returning({ caseNumber: bookingCases.caseNumber });
    if (row) return { ...row, isNew: true };
    const [active] = await db.select({ caseNumber: bookingCases.caseNumber }).from(bookingCases)
      .where(and(eq(bookingCases.bookingId, booking.id), eq(bookingCases.kind, kind), inArray(bookingCases.status, ["open", "in_progress"])));
    return active && { ...active, isNew: false };
  });
  if (!saved.isNew) return { ok: false, error: `You already have an open request, ${saved.caseNumber}. We will reply to that one.` };

  await audit({ actorId: user.id, action: "case.opened", entityType: "booking", entityId: booking.id, after: { caseNumber: saved.caseNumber, kind }, ip: info.ip });
  await mail({
    to: booking.contactEmail,
    subject: `We received your request ${saved.caseNumber}`,
    text: `Hello ${booking.contactName},\n\nWe received your ${kind} request for booking ${booking.reference}.\n\nCase number: ${saved.caseNumber}\n\nYour booking stays as it is until we reply.`,
  });
  return { ok: true, caseNumber: saved.caseNumber };
}

export async function listCases(active: boolean) {
  return getDb().select({
    id: bookingCases.id,
    caseNumber: bookingCases.caseNumber,
    kind: bookingCases.kind,
    status: bookingCases.status,
    createdAt: bookingCases.createdAt,
    reference: bookings.reference,
    contactName: bookings.contactName,
    assignee: users.fullName,
  }).from(bookingCases)
    .innerJoin(bookings, eq(bookings.id, bookingCases.bookingId))
    .leftJoin(users, eq(users.id, bookingCases.assignedToId))
    .where(inArray(bookingCases.status, active ? ["open", "in_progress"] : ["approved", "rejected", "closed"]))
    .orderBy(active ? bookingCases.createdAt : desc(bookingCases.createdAt)).limit(200);
}

/** Taking a case assigns it. Approving a cancellation also cancels the booking; staff make a change by hand. */
export async function updateCase(
  caseId: string, to: "in_progress" | "approved" | "rejected", resolution: string, actor: AuthUser, ip: string | null,
): Promise<ChangeResult> {
  if (!actor.permissions.has("cases.manage")) return { ok: false, error: "You cannot handle requests." };
  if (to !== "in_progress" && !resolution) return { ok: false, error: "Write a reply for the customer." };
  const db = getDb();
  // Only an active case can change, checked in the same statement so two staff cannot both answer it.
  const [row] = await db.update(bookingCases)
    .set(to === "in_progress" ? { status: to, assignedToId: actor.id } : { status: to, assignedToId: actor.id, resolution, closedAt: new Date() })
    .where(and(eq(bookingCases.id, caseId), inArray(bookingCases.status, ["open", "in_progress"]))).returning();
  if (!row) return { ok: false, error: "This request was already answered." };
  await audit({ actorId: actor.id, action: "case.updated", entityType: "booking", entityId: row.bookingId, after: { caseNumber: row.caseNumber, status: to }, ip });
  if (to === "in_progress") return { ok: true };

  const [booking] = await db.select().from(bookings).where(eq(bookings.id, row.bookingId));
  if (!booking) return { ok: true };
  await mail({
    to: booking.contactEmail,
    subject: `Reply to your request ${row.caseNumber}`,
    text: `Hello ${booking.contactName},\n\n${CASE_KIND[row.kind]} request ${row.caseNumber} for booking ${booking.reference}: ${to === "approved" ? "approved" : "not approved"}.\n\n${resolution}`,
  });
  if (to === "approved" && row.kind === "cancellation" && booking.status !== "cancelled") {
    return setBookingStatus(booking.id, "cancelled", actor.id, ip);
  }
  return { ok: true };
}
