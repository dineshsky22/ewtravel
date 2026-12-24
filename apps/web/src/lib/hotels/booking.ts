// Booking a hotel: checking the chosen rooms, the guest form, payment choices (pay now, deposit or pay at the
// hotel), saving the booking, confirming it with the hotel, the voucher details and free cancellation.
import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { bookingItems, bookings, travellers } from "@/db/schema";
import { audit } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth/service";
import { englishT, type T } from "@/lib/i18n";
import { sendMail, siteUrl } from "@/lib/mailer";
import { formatMoney } from "@/lib/money";
import { checkPromotion, claimPromotion } from "@/lib/promotions";
import type { RequestInfo } from "@/lib/request-info";
import { addDays, checkSearch, describeSearch, todayMY, type Params, type RoomRequest } from "@/lib/search";
import { checkEmail, checkName, checkPhone, isUuid, text, type FieldErrors } from "@/lib/validate";
import { getHotelProvider, toHotelSearch } from ".";
import { fitProblem, priceRoom, type RoomPrice } from "./pricing";
import type { Board, HotelResult, HotelSearch, RoomOption } from "./types";

export const GUEST_TITLES = ["Mr", "Ms", "Mrs"] as const;
/** Share of the total taken as a deposit, and how close to check-in a deposit is still offered. */
export const DEPOSIT_PERCENT = 30;
const DEPOSIT_MIN_DAYS = 14;

export type PayChoice = "full" | "deposit" | "hotel";

export type HotelSnapshot = {
  kind: "hotel";
  title: string;
  unitAmount: number;
  startsOn: string;
  inclusions: string[];
  cancellationPolicy: string;
  hotel: { id: string; name: string; stars: number; address: string; city: string; country: string; checkInFrom: string; checkOutBy: string; lat: number; lon: number };
  checkin: string;
  checkout: string;
  nights: number;
  rooms: {
    code: string; name: string; bed: string; board: Board; refundable: boolean; freeCancelUntil: string | null;
    adults: number; childAges: number[]; leadGuest: string; price: RoomPrice;
  }[];
  /** Paid at the hotel by foreign guests, not part of the total. */
  atHotel: number;
  payChoice: PayChoice;
  specialRequests: string | null;
  commissionPercent: number;
  commission: number;
  promotionCode: string | null;
  discount: number;
  search: Params;
  testData: boolean;
};

export const isHotelSnapshot = (s: unknown): s is HotelSnapshot => (s as { kind?: string } | null)?.kind === "hotel";

// ---------- Rooms ----------

export type Chosen = { request: RoomRequest; option: RoomOption; price: RoomPrice };

/** Checks every choice again: it exists, fits its group, and is not chosen more times than there are rooms left. */
export function chooseRooms(result: HotelResult, search: HotelSearch, raw: Params, t: T = englishT): { problems: string[]; rooms: Chosen[] } {
  const problems: string[] = [];
  const used = new Map<string, number>();
  const rooms: Chosen[] = [];
  search.rooms.forEach((request, i) => {
    const option = result.rooms.find((o) => o.code === raw[`r${i + 1}`]);
    if (!option) { problems.push(t("Room {n}: this rate is no longer available.", { n: i + 1 })); return; }
    const problem = fitProblem(option, request);
    if (problem) { problems.push(`${t("Room {n}", { n: i + 1 })}: ${option.name}. ${t(problem)}.`); return; }
    used.set(option.code, (used.get(option.code) ?? 0) + 1);
    if (used.get(option.code)! > option.left) { problems.push(t("Room {n}: the hotel has only {left} of these left.", { n: i + 1, left: option.left })); return; }
    rooms.push({ request, option, price: priceRoom(option, request, result.hotel.taxes) });
  });
  return { problems, rooms };
}

export const roomsTotal = (rooms: { price: RoomPrice }[]) => rooms.reduce((s, c) => s + c.price.total, 0);
export const roomsAtHotel = (rooms: { price: RoomPrice }[]) => rooms.reduce((s, c) => s + (c.price.atHotel?.amount ?? 0), 0);

/** The last day every room can still be cancelled for free, or null when any room is non-refundable. */
export function freeCancelUntil(rooms: { option?: RoomOption; refundable?: boolean; freeCancelUntil?: string | null }[]): string | null {
  const dates = rooms.map((r) => (r.option ? (r.option.refundable ? r.option.freeCancelUntil : null) : (r.refundable ? r.freeCancelUntil ?? null : null)));
  if (!dates.length || dates.some((d) => !d)) return null;
  return dates.sort()[0]!;
}

/**
 * Pay now is always offered. A deposit and paying at the hotel need every room to be free to cancel, so the hotel
 * is not left with an unpaid non-refundable room. The deposit balance is due on the last free cancellation day.
 */
export function payChoices(rooms: Chosen[], checkin: string, today = todayMY()) {
  const until = freeCancelUntil(rooms);
  const deposit = until && until > today && checkin >= addDays(today, DEPOSIT_MIN_DAYS) ? { percent: DEPOSIT_PERCENT, balanceDueOn: until } : null;
  return { full: true, deposit, hotel: Boolean(until) };
}

// ---------- The form ----------

export type HotelCheckoutInput = {
  search: Params;
  hotelId: string;
  choices: string[];
  leadGuests: { title: string; givenNames: string; surname: string }[];
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  specialRequests: string | null;
  payChoice: PayChoice;
  promotionCode: string | null;
  seen: number;
  submissionKey: string;
};

export function readHotelCheckout(form: FormData, roomCount: number) {
  const errors: FieldErrors = {};
  const values: Record<string, string> = {};
  const leadGuests = Array.from({ length: roomCount }, (_, k) => {
    const i = k + 1;
    const title = text(form.get(`title${i}`));
    const givenNames = text(form.get(`given${i}`)).replace(/\s+/g, " ");
    const surname = text(form.get(`surname${i}`)).replace(/\s+/g, " ");
    Object.assign(values, { [`title${i}`]: title, [`given${i}`]: givenNames, [`surname${i}`]: surname });
    if (!GUEST_TITLES.includes(title as (typeof GUEST_TITLES)[number])) errors[`title${i}`] = "Choose a title.";
    if (!givenNames || givenNames.length > 60) errors[`given${i}`] = "Enter the guest's first name.";
    if (!surname || surname.length > 60) errors[`surname${i}`] = "Enter the guest's last name.";
    return { title, givenNames, surname };
  });
  const contactName = checkName(form.get("contactName"), errors, "contactName");
  const contactEmail = checkEmail(form.get("contactEmail"), errors, "contactEmail");
  const contactPhone = checkPhone(form.get("contactPhone"), errors, "contactPhone") ?? "";
  if (!contactPhone && !errors.contactPhone) errors.contactPhone = "Enter a phone number the hotel can reach you on.";
  const specialRequests = text(form.get("specialRequests")).slice(0, 1000) || null;
  const payChoice = text(form.get("payChoice"));
  if (payChoice !== "full" && payChoice !== "deposit" && payChoice !== "hotel") errors.payChoice = "Choose how you want to pay.";
  if (form.get("agree") !== "on") errors.agree = "Please accept the booking terms and the cancellation policy.";
  const promotionCode = text(form.get("promotionCode")).toUpperCase() || null;
  Object.assign(values, { contactName, contactEmail, contactPhone, specialRequests: specialRequests ?? "", payChoice, promotionCode: promotionCode ?? "" });
  const key = text(form.get("submissionKey"));
  return {
    errors, values,
    input: {
      leadGuests, contactName, contactEmail, contactPhone, specialRequests, payChoice: payChoice as PayChoice, promotionCode,
      seen: Number(form.get("seen")) || 0, submissionKey: isUuid(key) ? key : crypto.randomUUID(),
    },
  };
}

// ---------- Saving ----------

export type HotelBookingResult =
  | { ok: true; reference: string }
  | { ok: false; error: "gone" | "promotion" | "pay_choice"; message?: string }
  | { ok: false; error: "price_changed"; total: number };

export async function createHotelBooking(input: HotelCheckoutInput, user: AuthUser, info: RequestInfo): Promise<HotelBookingResult> {
  const db = getDb();
  const findSame = async () => {
    const [row] = await db.select({ reference: bookings.reference }).from(bookings)
      .where(and(eq(bookings.submissionKey, input.submissionKey), eq(bookings.customerId, user.id)));
    return row?.reference;
  };
  const earlier = await findSame();
  if (earlier) return { ok: true, reference: earlier };

  const provider = getHotelProvider();
  const { values: searchValues, errors: searchErrors } = checkSearch("hotels", input.search);
  if (!provider || Object.keys(searchErrors).length) return { ok: false, error: "gone" };
  const search = toHotelSearch(searchValues);
  const result = await provider.getHotel(search, input.hotelId);
  if (!result) return { ok: false, error: "gone" };
  const raw = Object.fromEntries(input.choices.map((c, i) => [`r${i + 1}`, c]));
  const { problems, rooms } = chooseRooms(result, search, raw);
  if (problems.length || rooms.length !== search.rooms.length) return { ok: false, error: "gone" };
  const subtotal = roomsTotal(rooms);
  if (subtotal !== input.seen) return { ok: false, error: "price_changed", total: subtotal };

  const today = todayMY();
  const choices = payChoices(rooms, search.checkin, today);
  if ((input.payChoice === "deposit" && !choices.deposit) || (input.payChoice === "hotel" && !choices.hotel)) {
    return { ok: false, error: "pay_choice", message: "This way of paying is not available for these rooms. Choose another." };
  }
  let promotion = null;
  let discount = 0;
  if (input.promotionCode) {
    if (input.payChoice === "hotel") return { ok: false, error: "promotion", message: "Promotion codes apply only when you pay online." };
    const check = await checkPromotion(input.promotionCode, "hotel", subtotal, today);
    if (!check.ok) return { ok: false, error: "promotion", message: check.error };
    promotion = check.promotion;
    discount = check.discount;
  }
  const total = subtotal - discount;
  const { hotel } = result;
  const roomPrice = rooms.reduce((s, c) => s + c.price.room, 0);
  const commission = Math.round((roomPrice * provider.commissionPercent) / 100);
  const until = freeCancelUntil(rooms);
  const title = `${hotel.name}, ${describeSearch("hotels", searchValues).split(", ").slice(1).join(", ")}`;
  const snapshot: HotelSnapshot = {
    kind: "hotel",
    title,
    unitAmount: total,
    startsOn: search.checkin,
    inclusions: [...new Set(rooms.map((c) => (c.option.board === "breakfast" ? "Breakfast included" : "Room only")))],
    cancellationPolicy: until ? `Free cancellation until ${until}. After that the booking cannot be refunded.` : "Non-refundable: no refund if you cancel or do not arrive.",
    hotel: { id: hotel.id, name: hotel.name, stars: hotel.stars, address: hotel.address, city: hotel.city, country: hotel.country, checkInFrom: hotel.checkInFrom, checkOutBy: hotel.checkOutBy, lat: hotel.lat, lon: hotel.lon },
    checkin: search.checkin,
    checkout: search.checkout,
    nights: search.nights,
    rooms: rooms.map((c, i) => ({
      code: c.option.code, name: c.option.name, bed: c.option.bed, board: c.option.board, refundable: c.option.refundable, freeCancelUntil: c.option.freeCancelUntil,
      adults: c.request.adults, childAges: c.request.ages, price: c.price,
      leadGuest: `${input.leadGuests[i]!.title} ${input.leadGuests[i]!.givenNames} ${input.leadGuests[i]!.surname}`,
    })),
    atHotel: roomsAtHotel(rooms),
    payChoice: input.payChoice,
    specialRequests: input.specialRequests,
    commissionPercent: provider.commissionPercent,
    commission,
    promotionCode: promotion?.code ?? null,
    discount,
    search: searchValues,
    testData: provider.testData,
  };
  const deposit = input.payChoice === "deposit" && choices.deposit
    ? { depositAmount: Math.round((total * choices.deposit.percent) / 100), balanceDueOn: choices.deposit.balanceDueOn }
    : { depositAmount: null, balanceDueOn: null };

  const { newBookingReference } = await import("@/lib/bookings/reference");
  let saved: { id: string; reference: string } | null = null;
  for (let attempt = 0; attempt < 5 && !saved; attempt++) {
    const reference = newBookingReference();
    const outcome = await db.transaction(async (tx) => {
      if (promotion && !(await claimPromotion(tx, promotion.id, today))) return "promotion" as const;
      const [booking] = await tx.insert(bookings).values({
        reference,
        submissionKey: input.submissionKey,
        customerId: user.id,
        source: "web",
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        customerNote: input.specialRequests,
        status: "pending",
        currency: hotel.currency,
        totalAmount: total,
        ...deposit,
        payAtProperty: input.payChoice === "hotel",
        promotionId: promotion?.id ?? null,
        discountAmount: discount,
        priceCheckedAt: new Date(),
      }).onConflictDoNothing().returning({ id: bookings.id, reference: bookings.reference });
      if (!booking) {
        tx.rollback();
        return null;
      }
      await tx.insert(bookingItems).values({
        bookingId: booking.id,
        type: "hotel",
        title,
        startsAt: new Date(`${search.checkin}T${hotel.checkInFrom}:00+08:00`),
        endsAt: new Date(`${search.checkout}T${hotel.checkOutBy}:00+08:00`),
        quantity: rooms.length,
        amount: total,
        snapshot,
      });
      await tx.insert(travellers).values(input.leadGuests.map((g) => ({
        bookingId: booking.id, fullName: `${g.title} ${g.givenNames} ${g.surname}`, title: g.title, givenNames: g.givenNames, surname: g.surname, type: "adult" as const,
      })));
      return booking;
    }).catch((error: unknown) => {
      if (error instanceof Error && error.message.toLowerCase().includes("rollback")) return null;
      throw error;
    });
    if (outcome === "promotion") return { ok: false, error: "promotion", message: "This code has just run out. Remove it to book without it." };
    if (outcome) saved = outcome;
    else {
      const same = await findSame();
      if (same) return { ok: true, reference: same };
    }
  }
  if (!saved) throw new Error("Could not create a unique reference.");

  await audit({ actorId: user.id, action: "booking.created", entityType: "booking", entityId: saved.id, after: { reference: saved.reference, total, source: "web", hotel: hotel.id, payChoice: input.payChoice, promotion: promotion?.code ?? null }, ip: info.ip });
  await sendMail({
    to: input.contactEmail,
    subject: `We received your hotel booking ${saved.reference}`,
    text: [
      `Hello ${input.contactName},`,
      "",
      `We received your booking ${saved.reference} at ${hotel.name}.`,
      `Check-in ${search.checkin} from ${hotel.checkInFrom}, check-out ${search.checkout} by ${hotel.checkOutBy}. ${rooms.length} room${rooms.length > 1 ? "s" : ""}.`,
      `Total: ${formatMoney(total, hotel.currency)}${discount ? ` (after ${formatMoney(discount, hotel.currency)} off with ${promotion?.code})` : ""}`,
      input.payChoice === "hotel" ? "You pay at the hotel. We are confirming the booking with the hotel now."
        : input.payChoice === "deposit" ? `Pay the deposit of ${formatMoney(deposit.depositAmount ?? 0, hotel.currency)} to book the rooms. The balance is due by ${deposit.balanceDueOn}.`
        : "Pay to book the rooms. Your voucher follows once the hotel confirms.",
      "",
      snapshot.cancellationPolicy,
      "",
      `My Bookings: ${siteUrl()}/account/bookings/${saved.reference}`,
    ].join("\n"),
  }).catch((e) => console.error("[mail] hotel booking received:", e instanceof Error ? e.message : e));

  // Nothing to pay online: send it to the hotel straight away.
  if (input.payChoice === "hotel") {
    const { fulfilBooking } = await import("@/lib/bookings/service");
    await fulfilBooking(saved.id, null, info.ip).catch((e) => console.error("[hotel] pay at hotel booking:", e instanceof Error ? e.message : e));
  }
  return { ok: true, reference: saved.reference };
}

// ---------- With the hotel ----------

type Item = typeof bookingItems.$inferSelect;
type Booking = typeof bookings.$inferSelect;

/** Called by fulfilBooking for a hotel item: books the rooms with the hotel. */
export async function orderHotel(booking: Booking, item: Item): Promise<{ status: "confirmed" | "failed"; supplierReference?: string }> {
  const provider = getHotelProvider();
  if (!provider) throw new Error("No hotel supplier is set up.");
  const s = item.snapshot as HotelSnapshot;
  const answer = await provider.book({
    idempotencyKey: item.id,
    hotelId: s.hotel.id,
    checkin: s.checkin,
    checkout: s.checkout,
    rooms: s.rooms.map((r) => ({ code: r.code, adults: r.adults, childAges: r.childAges, leadGuest: r.leadGuest })),
    contact: { name: booking.contactName, email: booking.contactEmail, phone: booking.contactPhone },
    specialRequests: s.specialRequests,
  });
  return answer.status === "confirmed" ? { status: "confirmed", supplierReference: answer.supplierReference } : { status: "failed" };
}

/** A customer may cancel a hotel booking themselves while every room is still free to cancel. */
export function canCancelFree(booking: { status: string; items: { type: string; snapshot: unknown }[] }, today = todayMY()): string | null {
  if (booking.status !== "pending" && booking.status !== "confirmed") return null;
  const hotels = booking.items.filter((i) => isHotelSnapshot(i.snapshot));
  if (!hotels.length || hotels.length !== booking.items.length) return null;
  const until = freeCancelUntil(hotels.flatMap((i) => (i.snapshot as HotelSnapshot).rooms));
  return until && today <= until ? until : null;
}

export async function cancelHotelBooking(user: AuthUser, reference: string, ip: string | null): Promise<{ ok: true; refundDue: number } | { ok: false; error: string }> {
  const { getCustomerBooking, setBookingStatus } = await import("@/lib/bookings/service");
  const { paymentOptions } = await import("@/lib/payments/service");
  const booking = await getCustomerBooking(user.id, reference);
  if (!booking) return { ok: false, error: "This booking was not found." };
  if (!canCancelFree(booking)) return { ok: false, error: "Free cancellation is no longer available. Send a request instead." };
  const provider = getHotelProvider();
  for (const item of booking.items) {
    if (item.supplierReference && provider) {
      const answer = await provider.cancel(item.supplierReference).catch(() => ({ ok: false }));
      if (!answer.ok) return { ok: false, error: "The hotel did not answer. Try again in a minute, or contact us." };
    }
  }
  const changed = await setBookingStatus(booking.id, "cancelled", user.id, ip);
  if (!changed.ok) return changed;
  const { paid, refunded } = await paymentOptions(booking);
  const refundDue = Math.max(0, paid - refunded);
  await audit({ actorId: user.id, action: "booking.cancelled_free", entityType: "booking", entityId: booking.id, after: { refundDue }, ip });
  await sendMail({
    to: booking.contactEmail,
    subject: `Your booking ${booking.reference} is cancelled`,
    text: [
      `Hello ${booking.contactName},`,
      "",
      `Your hotel booking ${booking.reference} is cancelled free of charge.`,
      refundDue ? `We will refund ${formatMoney(refundDue, booking.currency)} to the way you paid. It can take 5 to 10 working days to show.` : "Nothing was paid, so there is nothing to refund.",
    ].join("\n"),
  }).catch((e) => console.error("[mail] hotel cancelled:", e instanceof Error ? e.message : e));
  return { ok: true, refundDue };
}
