// Booking a flight: the traveller form, saving the booking, and asking the airline for tickets after payment.
// A paid flight is "requested" until the airline returns a ticket number for every traveller; only then is it
// "issued", the booking confirmed and the e-ticket available. Passport numbers are encrypted before saving.
import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { bookingItems, bookings, travellers } from "@/db/schema";
import { findAirport } from "@/lib/airports";
import { audit } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth/service";
import { isCountry } from "@/lib/countries";
import { decrypt, encrypt } from "@/lib/crypto";
import { sendMail, siteUrl } from "@/lib/mailer";
import { formatMoney } from "@/lib/money";
import { checkPromotion, claimPromotion } from "@/lib/promotions";
import type { RequestInfo } from "@/lib/request-info";
import { checkSearch, describeSearch, todayMY, type Params } from "@/lib/search";
import { checkEmail, checkName, checkPhone, isUuid, text, type FieldErrors } from "@/lib/validate";
import { fareRules } from "@/components/flights/flight-parts";
import { englishT } from "@/lib/i18n";
import { getFlightProvider, toFlightSearch } from ".";
import type { Extra, Fare, Offer, OrderAnswer, OrderPassenger, OrderRequest, Slice } from "./types";

export const TITLES = { adult: ["Mr", "Ms", "Mrs"], child: ["Mstr", "Miss"], infant: ["Mstr", "Miss"] } as const;
export type PassengerType = keyof typeof TITLES;

/** What a flight booking item keeps. The base fields are the ones every booking item has. */
export type FlightSnapshot = {
  kind: "flight";
  title: string;
  unitAmount: number;
  startsOn: string;
  inclusions: string[];
  cancellationPolicy: string;
  search: Params;
  offerId: string;
  owner: Offer["owner"];
  slices: Slice[];
  fare: Fare;
  extras: { code: string; name: string; amount: number; passengerId: string }[];
  promotionCode: string | null;
  discount: number;
  testData: boolean;
};

export const isFlightSnapshot = (s: unknown): s is FlightSnapshot => (s as { kind?: string } | null)?.kind === "flight";

/** The traveller types a search asks for, in order: adults, then children, then infants. */
export function passengerTypes(v: Params): PassengerType[] {
  return [
    ...Array<PassengerType>(Number(v.adults) || 1).fill("adult"),
    ...Array<PassengerType>(Number(v.children) || 0).fill("child"),
    ...Array<PassengerType>(Number(v.infants) || 0).fill("infant"),
  ];
}

/** A passport is needed unless every airport is in Malaysia. */
export function needsPassport(slices: { segments: { from: string; to: string }[] }[]): boolean {
  return slices.some((s) => s.segments.some((g) => findAirport(g.from)?.country !== "Malaysia" || findAirport(g.to)?.country !== "Malaysia"));
}

function ageOn(dob: string, on: string): number {
  const [y1, m1, d1] = dob.split("-").map(Number) as [number, number, number];
  const [y2, m2, d2] = on.split("-").map(Number) as [number, number, number];
  return y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
}

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const NAME_RE = /^[A-Za-z][A-Za-z' -]{0,48}$/;

// ---------- The form ----------

export type CheckoutInput = {
  search: Params;
  offerId: string;
  fareCode: string;
  seen: number;
  submissionKey: string;
  passengers: (Omit<OrderPassenger, "id"> & { extras: string[] })[];
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  promotionCode: string;
};

/** Reads and checks the traveller form against the offer the page showed. */
export function readCheckoutForm(form: FormData, offer: Offer, fare: Fare, extras: Extra[]) {
  const errors: FieldErrors = {};
  const raw = (name: string) => text(form.get(name));
  const search = checkSearch("flights", Object.fromEntries([...form.entries()].filter(([k]) => k.startsWith("s.")).map(([k, v]) => [k.slice(2), String(v)]))).values;
  const types = passengerTypes(search);
  const first = offer.slices[0]!.segments[0]!.departLocal.slice(0, 10);
  const last = offer.slices.at(-1)!.segments.at(-1)!.arriveLocal.slice(0, 10);
  const passport = needsPassport(offer.slices);
  const today = todayMY();

  const passengers = types.map((type, i) => {
    const f = (name: string) => `p${i}.${name}`;
    const title = raw(f("title"));
    if (!(TITLES[type] as readonly string[]).includes(title)) errors[f("title")] = "Choose a title.";
    const givenNames = raw(f("givenNames")).replace(/\s+/g, " ");
    const surname = raw(f("surname")).replace(/\s+/g, " ");
    if (!NAME_RE.test(givenNames)) errors[f("givenNames")] = "Enter the given names in English letters, as on the passport.";
    if (!NAME_RE.test(surname)) errors[f("surname")] = "Enter the surname in English letters, as on the passport.";
    const gender = raw(f("gender"));
    if (gender !== "female" && gender !== "male") errors[f("gender")] = "Choose one.";
    const dateOfBirth = raw(f("dateOfBirth"));
    if (!isDate(dateOfBirth) || dateOfBirth > today) errors[f("dateOfBirth")] = "Enter the date of birth.";
    else if (type === "adult" && ageOn(dateOfBirth, first) < 12) errors[f("dateOfBirth")] = "An adult must be 12 or older on the day of the first flight.";
    else if (type === "child" && (ageOn(dateOfBirth, first) < 2 || ageOn(dateOfBirth, first) > 11)) errors[f("dateOfBirth")] = "A child must be 2 to 11 years old on the day of the first flight.";
    else if (type === "infant" && ageOn(dateOfBirth, last) >= 2) errors[f("dateOfBirth")] = "An infant must be under 2 for the whole trip. Search again with a child instead.";
    const nationality = raw(f("nationality"));
    if (!isCountry(nationality)) errors[f("nationality")] = "Choose the nationality.";
    const passportNumber = raw(f("passportNumber")).toUpperCase().replace(/[\s-]/g, "");
    const passportExpiresOn = raw(f("passportExpiresOn"));
    if (passport || passportNumber || passportExpiresOn) {
      if (!/^[A-Z0-9]{5,12}$/.test(passportNumber)) errors[f("passportNumber")] = "Enter the passport number, 5 to 12 letters and digits.";
      if (!isDate(passportExpiresOn)) errors[f("passportExpiresOn")] = "Enter the passport expiry date.";
      else if (passportExpiresOn < addMonths(last, 6)) errors[f("passportExpiresOn")] = "The passport must be valid for 6 months after the last flight. Renew it before you book.";
    }
    const chosen = extras.filter((x) => form.get(`p${i}.extra.${x.code}`) === "on" && (type !== "infant" || x.infants)).map((x) => x.code);
    return { type, title, givenNames, surname, gender: gender as "female" | "male", dateOfBirth, nationality, passportNumber: passportNumber || null, passportExpiresOn: passportExpiresOn || null, extras: chosen };
  });

  const contactName = checkName(form.get("contactName"), errors, "contactName");
  const contactEmail = checkEmail(form.get("contactEmail"), errors, "contactEmail");
  const contactPhone = checkPhone(form.get("contactPhone"), errors, "contactPhone") ?? "";
  if (!contactPhone && !errors.contactPhone) errors.contactPhone = "Enter a mobile number. The airline uses it if a flight changes.";
  if (form.get("agree") !== "on") errors.agree = "Confirm that the names match the passports and that you accept the fare rules.";

  const submissionKey = raw("submissionKey");
  const input: CheckoutInput = {
    search, offerId: offer.id, fareCode: fare.code, seen: Number(raw("seen")) || 0, submissionKey, passengers,
    contactName, contactEmail, contactPhone, promotionCode: raw("promotionCode"),
  };
  // Sent back to the form so nothing typed is lost. Passport numbers too: they never leave this request.
  const values = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v)]));
  return { valid: isUuid(submissionKey), errors, input, values };
}

function addMonths(date: string, months: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

// ---------- Prices ----------

export function extrasTotal(extras: Extra[], chosen: string[][]): number {
  return chosen.flat().reduce((sum, code) => sum + (extras.find((x) => x.code === code)?.amount ?? 0), 0);
}

/** What a fare's rules say, as one line each, for the snapshot, emails and the e-ticket. */
export function fareRuleLines(fare: Fare): string[] {
  return fareRules(fare, englishT).map((r) => r.text);
}

// ---------- Saving ----------

export type FlightBookingResult =
  | { ok: true; reference: string }
  | { ok: false; error: "gone" | "promotion"; message?: string }
  | { ok: false; error: "price_changed"; total: number };

export async function createFlightBooking(input: CheckoutInput, user: AuthUser, info: RequestInfo): Promise<FlightBookingResult> {
  const db = getDb();
  const findSame = async () => {
    const [row] = await db.select({ reference: bookings.reference }).from(bookings)
      .where(and(eq(bookings.submissionKey, input.submissionKey), eq(bookings.customerId, user.id)));
    return row?.reference;
  };
  const earlier = await findSame();
  if (earlier) return { ok: true, reference: earlier };

  const provider = getFlightProvider();
  const search = toFlightSearch(input.search);
  const offer = provider ? await provider.getOffer(search, input.offerId) : null;
  const fare = offer?.fares.find((f) => f.code === input.fareCode);
  if (!provider || !offer || !fare) return { ok: false, error: "gone" };
  if (fare.total !== input.seen) return { ok: false, error: "price_changed", total: fare.total };

  const extras = provider.extras(offer, fare);
  const subtotal = fare.total + extrasTotal(extras, input.passengers.map((p) => p.extras));
  const today = todayMY();
  let promotion = null;
  let discount = 0;
  if (input.promotionCode) {
    const check = await checkPromotion(input.promotionCode, "flight", subtotal, today);
    if (!check.ok) return { ok: false, error: "promotion", message: check.error };
    promotion = check.promotion;
    discount = check.discount;
  }
  const total = subtotal - discount;

  const people = input.passengers.map((p) => ({ ...p, id: randomUUID() }));
  const first = offer.slices[0]!.segments[0]!;
  const lastSeg = offer.slices.at(-1)!.segments.at(-1)!;
  const title = `Flight ${describeSearch("flights", input.search).split(", ").slice(0, input.search.trip === "multi" ? Number(input.search.legs) || 2 : 2).join(", ")}, ${offer.owner.name}`;
  const snapshot: FlightSnapshot = {
    kind: "flight",
    title,
    unitAmount: total,
    startsOn: first.departLocal.slice(0, 10),
    inclusions: fareRuleLines(fare).slice(0, 2),
    cancellationPolicy: fareRuleLines(fare).slice(2, 4).join(". ") + ". Fees are per traveller.",
    search: input.search,
    offerId: offer.id,
    owner: offer.owner,
    slices: offer.slices,
    fare,
    extras: people.flatMap((p) => p.extras.map((code) => {
      const x = extras.find((e) => e.code === code)!;
      return { code, name: x.name, amount: x.amount, passengerId: p.id };
    })),
    promotionCode: promotion?.code ?? null,
    discount,
    testData: provider.testData,
  };

  const { newBookingReference } = await import("@/lib/bookings/reference");
  let saved: { id: string; reference: string } | null = null;
  for (let attempt = 0; attempt < 5 && !saved; attempt++) {
    const reference = newBookingReference();
    const result = await db.transaction(async (tx) => {
      if (promotion && !(await claimPromotion(tx, promotion.id, today))) return "promotion" as const;
      const [booking] = await tx.insert(bookings).values({
        reference,
        submissionKey: input.submissionKey,
        customerId: user.id,
        source: "web",
        contactName: input.contactName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        status: "pending",
        currency: fare.currency,
        totalAmount: total,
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
        type: "flight",
        title,
        startsAt: new Date(first.departAt),
        endsAt: new Date(lastSeg.arriveAt),
        quantity: people.length,
        amount: total,
        snapshot,
      });
      await tx.insert(travellers).values(people.map((p) => ({
        id: p.id,
        bookingId: booking.id,
        fullName: `${p.title} ${p.givenNames} ${p.surname}`,
        title: p.title,
        givenNames: p.givenNames,
        surname: p.surname,
        type: p.type,
        gender: p.gender,
        dateOfBirth: p.dateOfBirth,
        nationality: p.nationality,
        passportNumberEncrypted: p.passportNumber ? encrypt(p.passportNumber) : null,
        passportExpiresOn: p.passportExpiresOn,
      })));
      return booking;
    }).catch((error: unknown) => {
      // A rollback after a taken reference or a repeated form lands here; anything else is a real error.
      if (error instanceof Error && error.message.toLowerCase().includes("rollback")) return null;
      throw error;
    });
    if (result === "promotion") return { ok: false, error: "promotion", message: "This code has just run out. Remove it to book without it." };
    if (result) saved = result;
    else {
      const same = await findSame();
      if (same) return { ok: true, reference: same };
    }
  }
  if (!saved) throw new Error("Could not create a unique reference.");

  await audit({ actorId: user.id, action: "booking.created", entityType: "booking", entityId: saved.id, after: { reference: saved.reference, total, source: "web", flight: offer.id, promotion: promotion?.code ?? null }, ip: info.ip });
  await sendMail({
    to: input.contactEmail,
    subject: `We received your flight booking ${saved.reference}`,
    text: [
      `Hello ${input.contactName},`,
      "",
      `We are holding your flight booking ${saved.reference}: ${title}.`,
      `Travellers: ${people.map((p) => `${p.title} ${p.givenNames} ${p.surname}`).join(", ")}`,
      `Total: ${formatMoney(total, fare.currency)}${discount ? ` (after ${formatMoney(discount, fare.currency)} off with ${promotion?.code})` : ""}`,
      "",
      "Pay to book the seats. Your e-ticket follows once the airline issues it.",
      `Pay here: ${siteUrl()}/account/bookings/${saved.reference}`,
    ].join("\n"),
  }).catch((e) => console.error("[mail] flight booking received:", e instanceof Error ? e.message : e));
  return { ok: true, reference: saved.reference };
}

// ---------- Tickets ----------

type Item = typeof bookingItems.$inferSelect;
type Booking = typeof bookings.$inferSelect;

async function orderRequest(booking: Booking, item: Item): Promise<OrderRequest> {
  const s = item.snapshot as FlightSnapshot;
  const people = await getDb().select().from(travellers).where(eq(travellers.bookingId, booking.id)).orderBy(travellers.createdAt);
  return {
    idempotencyKey: item.id,
    search: toFlightSearch(s.search),
    offerId: s.offerId,
    fareCode: s.fare.code,
    passengers: people.map((p) => ({
      id: p.id,
      type: p.type ?? "adult",
      title: p.title ?? "",
      givenNames: p.givenNames ?? "",
      surname: p.surname ?? "",
      gender: p.gender === "female" ? "female" : "male",
      dateOfBirth: p.dateOfBirth ?? "",
      nationality: p.nationality ?? "",
      passportNumber: p.passportNumberEncrypted ? decrypt(p.passportNumberEncrypted) : null,
      passportExpiresOn: p.passportExpiresOn,
    })),
    extras: s.extras.map((x) => ({ code: x.code, passengerId: x.passengerId })),
    contact: { name: booking.contactName, email: booking.contactEmail, phone: booking.contactPhone },
  };
}

/**
 * Saves what the airline said. Tickets count only when every traveller has one; otherwise the item stays
 * "requested", so a payment alone never makes a flight look ticketed.
 */
async function applyAnswer(item: Item, request: OrderRequest, answer: OrderAnswer): Promise<{ status: "requested" | "issued" | "failed"; supplierReference?: string }> {
  const db = getDb();
  if (answer.status === "failed") return { status: "failed" };
  const complete = answer.status === "issued"
    && request.passengers.every((p) => answer.tickets.some((t) => t.passengerId === p.id && /^[\w-]{6,20}$/.test(t.number)));
  if (!complete) return { status: "requested", supplierReference: answer.pnr };
  await db.transaction(async (tx) => {
    for (const t of answer.tickets) {
      await tx.update(travellers).set({ ticketNumber: t.number }).where(and(eq(travellers.id, t.passengerId), eq(travellers.bookingId, item.bookingId)));
    }
  });
  return { status: "issued", supplierReference: answer.pnr };
}

/** Called by fulfilBooking for a flight item: books with the airline and asks for the tickets. */
export async function orderFlight(booking: Booking, item: Item) {
  const provider = getFlightProvider();
  if (!provider) throw new Error("No flight supplier is set up.");
  const request = await orderRequest(booking, item);
  return applyAnswer(item, request, await provider.createOrder(request));
}

/** Staff: asks the airline again about a flight whose tickets were not issued yet. */
export async function checkTicketing(itemId: string, actor: AuthUser, ip: string | null): Promise<{ ok: true; status: string } | { ok: false; error: string }> {
  if (!actor.permissions.has("bookings.manage")) return { ok: false, error: "You cannot change bookings." };
  const db = getDb();
  const [row] = await db.select({ item: bookingItems, booking: bookings }).from(bookingItems)
    .innerJoin(bookings, eq(bookings.id, bookingItems.bookingId)).where(eq(bookingItems.id, itemId));
  if (!row || row.item.type !== "flight" || !isFlightSnapshot(row.item.snapshot)) return { ok: false, error: "Flight not found." };
  if (row.item.fulfilmentStatus !== "requested" || !row.item.supplierReference) {
    return { ok: false, error: "Only a flight the airline is holding (with a PNR) can be checked." };
  }
  const provider = getFlightProvider();
  if (!provider) return { ok: false, error: "No flight supplier is set up." };
  const request = await orderRequest(row.booking, row.item);
  const result = await applyAnswer(row.item, request, await provider.checkOrder(row.item.supplierReference, request));
  if (result.status === "requested") return { ok: true, status: "requested" };
  const { setItemFulfilment } = await import("@/lib/bookings/service");
  const saved = await setItemFulfilment(itemId, result.status, result.supplierReference ?? row.item.supplierReference, actor, ip);
  return saved.ok ? { ok: true, status: result.status } : saved;
}

/** True when the booking's flights all have tickets, so the e-ticket can be downloaded. */
export function hasETicket(booking: { status: string; items: Item[]; travellers: { ticketNumber: string | null }[] }): boolean {
  const flights = booking.items.filter((i) => i.type === "flight");
  return (booking.status === "confirmed" || booking.status === "completed") && flights.length > 0
    && flights.every((i) => i.fulfilmentStatus === "issued") && booking.travellers.every((t) => !!t.ticketNumber);
}

