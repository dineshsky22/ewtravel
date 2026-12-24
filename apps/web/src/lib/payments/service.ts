// Payments, deposits and refunds through Stripe Checkout.
//
// Rules that keep money safe:
// - Stripe is the source of truth. Every webhook and return visit fetches the latest state from Stripe
//   instead of trusting the message, so events arriving late or out of order cannot move a payment backwards.
// - A payment only moves forward (created → pending → succeeded/failed/expired), checked in the same UPDATE,
//   so emails, supplier bookings and the booking's payment status happen once even if Stripe sends an event twice.
// - One payment page per booking at a time (a unique index), and each page is created with an idempotency key,
//   so a double click, a second tab or a retry after a timeout cannot charge twice.
// - Card details never reach this server: the customer types them on Stripe's page.
import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { getDb } from "@/db/client";
import { bookings, payments, refunds } from "@/db/schema";
import { audit } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth/service";
import { PAYMENT_METHOD, PAYMENT_PURPOSE } from "@/lib/bookings/labels";
import { sendMail, siteUrl, type Mail } from "@/lib/mailer";
import { formatMoney } from "@/lib/money";
import { allowedMethods, demoPayments, getStripe, MIN_PAYMENT, PAGE_MINUTES, REUSE_MINUTES } from "./stripe";

type Payment = typeof payments.$inferSelect;
type Booking = typeof bookings.$inferSelect;
type Refund = typeof refunds.$inferSelect;
export type Purpose = Payment["purpose"];
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function mail(message: Mail) {
  try {
    await sendMail(message);
  } catch (error) {
    console.error(`[mail] Could not send "${message.subject}":`, error instanceof Error ? error.message : error);
  }
}

/** Today in Malaysia, YYYY-MM-DD. */
export const todayMY = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });

const OPEN = ["created", "pending"] as const;
const bookingLink = (reference: string) => `${siteUrl()}/account/bookings/${reference}`;

/** A network problem or timeout: Stripe may or may not have done the work. */
function noAnswer(error: unknown) {
  const type = (error as { type?: string } | null)?.type;
  return type === "StripeConnectionError" || type === "StripeAPIError" || type === "StripeRateLimitError" || !type;
}
function stripeMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

// ---------- What is owed ----------

async function sums(bookingId: string) {
  const db = getDb();
  const [paid] = await db.select({ total: sql<string>`coalesce(sum(${payments.amount}), 0)` }).from(payments)
    .where(and(eq(payments.bookingId, bookingId), eq(payments.state, "succeeded")));
  const [refunded] = await db.select({ total: sql<string>`coalesce(sum(${refunds.amount}), 0)` }).from(refunds)
    .innerJoin(payments, eq(payments.id, refunds.paymentId))
    .where(and(eq(payments.bookingId, bookingId), eq(refunds.state, "succeeded")));
  return { paid: Number(paid?.total ?? 0), refunded: Number(refunded?.total ?? 0) };
}

export type PayOptions = {
  /** What is left to pay. 0 when nothing can be paid now. */
  due: number;
  paid: number;
  refunded: number;
  /** Offered only before anything is paid and while the balance date is still ahead. */
  deposit: number | null;
  /** A bank payment (FPX) is waiting for the bank's answer. */
  processing: boolean;
};

export async function paymentOptions(booking: Booking): Promise<PayOptions> {
  const { paid, refunded } = await sums(booking.id);
  const [waiting] = await getDb().select({ id: payments.id }).from(payments)
    .where(and(eq(payments.bookingId, booking.id), eq(payments.state, "pending")));
  // Paid at the hotel: nothing is taken online.
  const open = (booking.status === "pending" || booking.status === "confirmed") && !booking.payAtProperty;
  const due = open && refunded === 0 ? Math.max(0, booking.totalAmount - paid) : 0;
  const deposit = due && paid === 0 && booking.depositAmount && booking.balanceDueOn && booking.balanceDueOn > todayMY()
    ? booking.depositAmount : null;
  return { due, paid, refunded, deposit, processing: Boolean(waiting) };
}

/** Works out the booking's payment status from its payments and refunds. */
export async function recomputePaymentStatus(bookingId: string, actorId: string | null) {
  const db = getDb();
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
  if (!booking) return;
  const { paid, refunded } = await sums(bookingId);
  const next: Booking["paymentStatus"] = refunded > 0
    ? (refunded >= paid ? "refunded" : "partially_refunded")
    : paid === 0 ? "unpaid" : paid >= booking.totalAmount ? "paid" : "deposit_paid";
  if (next === booking.paymentStatus) return;
  await db.update(bookings).set({ paymentStatus: next }).where(eq(bookings.id, bookingId));
  await audit({
    actorId, action: "booking.payment_status_changed", entityType: "booking", entityId: bookingId,
    before: { paymentStatus: booking.paymentStatus }, after: { paymentStatus: next, paid, refunded },
  });
}

// ---------- Start a payment ----------

/**
 * Sends the customer to Stripe's payment page for their own booking. Calling it again
 * while a page is open returns the same page, so the customer can never have two.
 */
export async function startPayment(user: AuthUser, reference: string, choice: "deposit" | "full", locale: "en" | "ms"): Promise<Result<{ url: string }>> {
  const stripe = getStripe();
  const demo = !stripe && demoPayments();
  if (!stripe && !demo) return { ok: false, error: "Online payment is not switched on yet. Contact us to pay." };
  const db = getDb();

  for (let attempt = 0; attempt < 4; attempt++) {
    const [booking] = await db.select().from(bookings)
      .where(and(eq(bookings.reference, reference.toUpperCase()), eq(bookings.customerId, user.id)));
    if (!booking) return { ok: false, error: "Booking not found." };
    if (booking.status !== "pending" && booking.status !== "confirmed") return { ok: false, error: "This booking can no longer be paid." };
    const options = await paymentOptions(booking);
    if (options.processing) return { ok: false, error: "Your last payment is still with your bank. We will email you when it is done." };
    if (options.due <= 0) return { ok: false, error: "There is nothing to pay for this booking." };
    const purpose: Purpose = choice === "deposit" && options.deposit ? "deposit" : options.paid > 0 ? "balance" : "full";
    const amount = purpose === "deposit" ? options.deposit! : options.due;
    if (amount < MIN_PAYMENT) return { ok: false, error: "This amount is too small to pay online. Contact us to pay." };

    const [open] = await db.select().from(payments).where(and(eq(payments.bookingId, booking.id), inArray(payments.state, [...OPEN])));
    if (open) {
      const fresh = open.checkoutSessionId ? await syncPayment(open.id) : open;
      if (fresh.state !== "created") continue; // It was paid, failed or expired meanwhile: work it out again.
      // The same page is reused while it is open for long enough to pay. The idempotency key is reused
      // only while the request would be identical, because Stripe refuses a key with different details.
      const sameRequest = fresh.purpose === purpose && fresh.amount === amount;
      const longEnough = fresh.expiresAt && fresh.expiresAt.getTime() - Date.now() > 5 * 60_000;
      if (sameRequest && fresh.checkoutUrl && longEnough) return { ok: true, url: fresh.checkoutUrl };
      if (stripe && sameRequest && !fresh.checkoutSessionId && Date.now() - fresh.createdAt.getTime() < REUSE_MINUTES * 60_000) {
        return openPage(stripe, fresh, booking, locale);
      }
      await closePayment(fresh, "Replaced by a new payment page.");
      continue;
    }

    const [row] = await db.insert(payments).values({
      bookingId: booking.id, purpose, amount, currency: booking.currency, gateway: stripe ? "stripe" : "demo", idempotencyKey: `pay-${randomUUID()}`,
    }).onConflictDoNothing().returning();
    if (!row) continue; // A second click made one at the same moment: use that one.
    await audit({ actorId: user.id, action: "payment.started", entityType: "booking", entityId: booking.id, after: { payment: row.id, purpose, amount } });
    return stripe ? openPage(stripe, row, booking, locale) : openDemoPage(row);
  }
  return { ok: false, error: "Please try again." };
}

// ---------- Demo gateway (no money moves) ----------

async function openDemoPage(row: Payment): Promise<Result<{ url: string }>> {
  const url = `${siteUrl()}/pay/demo/${row.id}`;
  await getDb().update(payments).set({ checkoutSessionId: `demo_${row.id}`, checkoutUrl: url, expiresAt: new Date(row.createdAt.getTime() + PAGE_MINUTES * 60_000) })
    .where(eq(payments.id, row.id));
  return { ok: true, url };
}

/** The open demo payment of the customer's own booking, for the demo payment page. */
export async function getDemoPayment(user: AuthUser, paymentId: string) {
  const [row] = await getDb().select({ payment: payments, booking: bookings }).from(payments).innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .where(and(eq(payments.id, paymentId), eq(payments.gateway, "demo"), eq(bookings.customerId, user.id)));
  return row ?? null;
}

/** "Pays" a demo payment: recorded exactly like a card payment confirmed by Stripe. */
export async function completeDemoPayment(user: AuthUser, paymentId: string): Promise<Result<{ reference: string }>> {
  const found = await getDemoPayment(user, paymentId);
  if (!found) return { ok: false, error: "Payment not found." };
  const { payment: row, booking } = found;
  if (row.expiresAt && row.expiresAt < new Date()) return { ok: false, error: "This payment page has expired. Start the payment again." };
  const [changed] = await getDb().update(payments).set({ state: "succeeded", method: "card", gatewayReference: `demo_pi_${row.id}`, paidAt: new Date() })
    .where(and(eq(payments.id, row.id), eq(payments.state, "created"))).returning();
  if (changed) await afterPaymentChange(changed, row.amount);
  return { ok: true, reference: booking.reference };
}

async function openPage(stripe: Stripe, row: Payment, booking: Booking, locale: "en" | "ms"): Promise<Result<{ url: string }>> {
  const label = `${PAYMENT_PURPOSE[row.purpose]} for booking ${booking.reference}`;
  const back = `${siteUrl()}/account/bookings/${booking.reference}?payment=${row.id}`;
  // Every value comes from the saved row, so a retry sends exactly the same request as the first try.
  // Stripe needs the page open at least 30 minutes after it is made, which a retry within REUSE_MINUTES keeps.
  const expiresAt = Math.floor(row.createdAt.getTime() / 1000) + PAGE_MINUTES * 60;
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      allowed_payment_method_types: allowedMethods(),
      line_items: [{ quantity: 1, price_data: { currency: row.currency.toLowerCase(), unit_amount: row.amount, product_data: { name: label } } }],
      customer_email: booking.contactEmail,
      client_reference_id: booking.reference,
      metadata: { payment_id: row.id, booking_reference: booking.reference },
      payment_intent_data: { description: label, metadata: { payment_id: row.id, booking_reference: booking.reference } },
      expires_at: expiresAt,
      success_url: back,
      cancel_url: `${back}&cancelled=1`,
      locale: locale === "ms" ? "ms" : "en",
    }, { idempotencyKey: row.idempotencyKey });
  } catch (error) {
    console.error(`[payments] Could not open the payment page for ${booking.reference}:`, stripeMessage(error));
    if (noAnswer(error)) return { ok: false, error: "The payment service did not answer. No money was taken. Try again in a minute." };
    await closePayment(row, `Stripe refused the payment page: ${stripeMessage(error)}`.slice(0, 500));
    return { ok: false, error: "Online payment is not available for this booking right now. Contact us to pay." };
  }
  if (!session.url) return { ok: false, error: "Please try again." };
  await getDb().update(payments).set({ checkoutSessionId: session.id, checkoutUrl: session.url, expiresAt: new Date(session.expires_at * 1000) })
    .where(eq(payments.id, row.id));
  return { ok: true, url: session.url };
}

/** Ends an unfinished payment so a new one can start. If it turns out to be paid, it is recorded as paid instead. */
async function closePayment(row: Payment, reason: string) {
  if (row.gateway === "demo") {
    const [closed] = await getDb().update(payments).set({ state: "expired", failureReason: reason })
      .where(and(eq(payments.id, row.id), eq(payments.state, "created"))).returning();
    if (closed) await audit({ actorId: null, action: "payment.expired", entityType: "booking", entityId: row.bookingId, after: { payment: row.id, reason } });
    return;
  }
  if (row.checkoutSessionId) {
    // The page is closed at Stripe first. Stripe refuses if it was just paid; syncPayment then records the payment.
    // If Stripe does not answer, the payment stays open and is closed on the next try.
    const stripe = getStripe();
    if (!stripe) return;
    try {
      await stripe.checkout.sessions.expire(row.checkoutSessionId);
    } catch (error) {
      console.warn(`[payments] Could not close payment page ${row.checkoutSessionId}:`, stripeMessage(error));
    }
    await syncPayment(row.id);
    return;
  }
  // No page was ever saved, so nobody had a link to pay with.
  const [closed] = await getDb().update(payments).set({ state: "failed", failureReason: reason })
    .where(and(eq(payments.id, row.id), eq(payments.state, "created"), isNull(payments.checkoutSessionId))).returning();
  if (closed) await audit({ actorId: null, action: "payment.failed", entityType: "booking", entityId: row.bookingId, after: { payment: row.id, reason } });
}

/** Cancelling a booking closes its payment page, so nobody pays for a trip that is off. */
export async function closeOpenPayments(bookingId: string) {
  const open = await getDb().select().from(payments).where(and(eq(payments.bookingId, bookingId), eq(payments.state, "created")));
  for (const row of open) await closePayment(row, "The booking was closed.");
}

// ---------- What Stripe says ----------

const FROM: Record<"pending" | "succeeded" | "failed" | "expired", Payment["state"][]> = {
  pending: ["created"],
  succeeded: ["created", "pending"],
  failed: ["created", "pending"],
  expired: ["created"],
};

/**
 * Asks Stripe for the latest state of a payment page and records it. Safe to call any number of times.
 * With strict, a Stripe problem throws (the webhook then asks Stripe to send the event again); otherwise it is logged.
 */
export async function syncPayment(paymentId: string, strict = false): Promise<Payment> {
  const db = getDb();
  const [row] = await db.select().from(payments).where(eq(payments.id, paymentId));
  if (!row) throw new Error("Payment not found.");
  const stripe = getStripe();
  if (!stripe || !row.checkoutSessionId || (row.state !== "created" && row.state !== "pending")) return row;
  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.retrieve(row.checkoutSessionId, { expand: ["payment_intent.payment_method"] });
  } catch (error) {
    if (strict) throw error;
    console.error(`[payments] Could not check ${row.checkoutSessionId}:`, stripeMessage(error));
    return row;
  }
  return applySession(row, session);
}

async function applySession(row: Payment, session: Stripe.Checkout.Session): Promise<Payment> {
  if (session.id !== row.checkoutSessionId || session.metadata?.payment_id !== row.id) throw new Error(`Session ${session.id} does not belong to payment ${row.id}.`);
  const intent = typeof session.payment_intent === "object" ? session.payment_intent : null;
  let next: keyof typeof FROM | null = null;
  if (session.status === "expired") next = "expired";
  else if (session.status === "complete" && session.payment_status === "paid") next = "succeeded";
  else if (session.status === "complete") next = intent && (intent.status === "requires_payment_method" || intent.status === "canceled") ? "failed" : "pending";
  if (!next) return row;

  const method = intent && typeof intent.payment_method === "object" && intent.payment_method ? intent.payment_method.type : intent?.payment_method_types[0] ?? null;
  const intentId = intent?.id ?? (typeof session.payment_intent === "string" ? session.payment_intent : null);
  // What Stripe took is what is recorded, even in the unexpected case that it differs from what was asked.
  const amount = next === "succeeded" && session.amount_total ? session.amount_total : row.amount;
  const [changed] = await getDb().update(payments).set({
    state: next,
    method: method ?? row.method,
    gatewayReference: intentId ?? row.gatewayReference,
    amount,
    paidAt: next === "succeeded" ? new Date() : null,
    failureReason: next === "failed" ? (intent?.last_payment_error?.message ?? "The bank did not approve the payment.").slice(0, 500) : null,
  }).where(and(eq(payments.id, row.id), inArray(payments.state, FROM[next]))).returning();
  if (!changed) {
    const [now] = await getDb().select().from(payments).where(eq(payments.id, row.id));
    return now ?? row;
  }
  await afterPaymentChange(changed, row.amount);
  return changed;
}

async function afterPaymentChange(payment: Payment, asked: number) {
  await audit({
    actorId: null, action: `payment.${payment.state}`, entityType: "booking", entityId: payment.bookingId,
    after: { payment: payment.id, amount: payment.amount, method: payment.method, gatewayReference: payment.gatewayReference },
  });
  if (payment.amount !== asked) {
    await audit({ actorId: null, action: "payment.amount_differs", entityType: "booking", entityId: payment.bookingId, after: { payment: payment.id, asked, taken: payment.amount } });
  }
  if (payment.state !== "succeeded" && payment.state !== "failed") return;
  await recomputePaymentStatus(payment.bookingId, null);
  const [booking] = await getDb().select().from(bookings).where(eq(bookings.id, payment.bookingId));
  if (!booking) return;
  const amount = formatMoney(payment.amount, payment.currency);

  if (payment.state === "failed") {
    await mail({
      to: booking.contactEmail,
      subject: `Your payment for ${booking.reference} did not go through`,
      text: `Hello ${booking.contactName},\n\nYour payment of ${amount} for booking ${booking.reference} did not go through. No money was taken.\n\nYou can try again in My Bookings: ${bookingLink(booking.reference)}`,
    });
    return;
  }

  const { paid } = await sums(booking.id);
  const left = booking.totalAmount - paid;
  await mail({
    to: booking.contactEmail,
    subject: `Payment received for ${booking.reference}`,
    text: [
      `Hello ${booking.contactName},`,
      "",
      `We received your payment of ${amount} for booking ${booking.reference}.`,
      `Paid by: ${PAYMENT_METHOD[payment.method ?? ""] ?? "online payment"}`,
      `Paid so far: ${formatMoney(paid, booking.currency)} of ${formatMoney(booking.totalAmount, booking.currency)}`,
      ...(left > 0 ? [`Balance: ${formatMoney(left, booking.currency)}${booking.balanceDueOn ? `, to pay by ${booking.balanceDueOn}` : ""}`] : []),
      "",
      booking.status === "confirmed" ? "Your booking is confirmed." : "We will email you again when your booking is confirmed.",
      "",
      `My Bookings: ${bookingLink(booking.reference)}`,
    ].join("\n"),
  });

  if (booking.status === "pending") {
    // Paying sends the booking to the supplier. The booking service is loaded here to avoid a circular import at start-up.
    const { fulfilBooking } = await import("@/lib/bookings/service");
    try {
      const sent = await fulfilBooking(booking.id, null, null);
      if (!sent.ok) console.info(`[payments] ${booking.reference} paid; supplier step: ${sent.error}`);
    } catch (error) {
      console.error(`[payments] ${booking.reference} paid, but sending to the supplier failed:`, stripeMessage(error));
    }
  } else {
    // Paid after the booking was cancelled or failed (for example on a page opened before). Staff refund it.
    await audit({ actorId: null, action: "payment.on_closed_booking", entityType: "booking", entityId: booking.id, after: { payment: payment.id, status: booking.status } });
  }
}

// ---------- Webhook ----------

export type EventResult = { paymentId: string | null };

/** Handles one verified Stripe event. Throws when Stripe should send it again later. */
export async function handleEvent(event: Stripe.Event): Promise<EventResult> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired": {
      const id = event.data.object.id;
      const [row] = await getDb().select({ id: payments.id }).from(payments).where(eq(payments.checkoutSessionId, id));
      if (!row) {
        // The page may have been made a moment ago and not saved yet: Stripe sends the event again later.
        const paymentId = event.data.object.metadata?.payment_id ?? "";
        const [known] = /^[0-9a-f-]{36}$/i.test(paymentId)
          ? await getDb().select({ id: payments.id }).from(payments)
            .where(and(eq(payments.id, paymentId), eq(payments.state, "created"), isNull(payments.checkoutSessionId)))
          : [];
        if (known && Date.now() - event.created * 1000 < 3600_000) throw new Error(`Payment ${paymentId} has no page saved yet.`);
        return { paymentId: null };
      }
      await syncPayment(row.id, true);
      return { paymentId: row.id };
    }
    case "refund.created":
    case "refund.updated":
    case "refund.failed":
    case "charge.refund.updated": {
      const refund = await syncRefundFromStripe(event.data.object.id);
      return { paymentId: refund?.paymentId ?? null };
    }
    default:
      return { paymentId: null };
  }
}

// ---------- Refunds ----------

const REFUND_FROM: Refund["state"][] = ["requested", "approved", "processing"];

function refundState(status: string | null): Refund["state"] {
  if (status === "succeeded") return "succeeded";
  if (status === "failed" || status === "canceled") return "failed";
  return "processing";
}

/** How much of a payment can still be refunded, counting refunds that are under way. */
async function refundable(payment: Payment, db: Pick<ReturnType<typeof getDb>, "select">) {
  const [taken] = await db.select({ total: sql<string>`coalesce(sum(${refunds.amount}), 0)` }).from(refunds)
    .where(and(eq(refunds.paymentId, payment.id), inArray(refunds.state, ["requested", "approved", "processing", "succeeded"])));
  return payment.amount - Number(taken?.total ?? 0);
}

export type RefundInput = { paymentId: string; amount: number; reason: string; method: "gateway" | "bank_transfer"; bankReference: string | null };

/** Finance staff refund a payment, through Stripe or by recording a bank transfer they made. */
export async function refundPayment(actor: AuthUser, input: RefundInput, ip: string | null): Promise<Result<{ note?: string }>> {
  if (!actor.permissions.has("payments.refund")) return { ok: false, error: "You cannot refund payments." };
  const db = getDb();
  // The payment row is locked while the refund is saved, so two staff cannot refund the same money twice.
  const saved = await db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.id, input.paymentId)).for("update");
    if (payment?.state !== "succeeded") return { error: "Only a successful payment can be refunded." };
    if (input.method === "gateway" && (!["stripe", "demo"].includes(payment.gateway) || !payment.gatewayReference)) return { error: "This payment was not made through Stripe." };
    const left = await refundable(payment, tx);
    if (input.amount <= 0 || input.amount > left) return { error: `You can refund at most ${formatMoney(Math.max(0, left), payment.currency)} of this payment.` };
    const bank = input.method === "bank_transfer";
    const [refund] = await tx.insert(refunds).values({
      paymentId: payment.id, amount: input.amount, reason: input.reason, method: input.method, approvedById: actor.id,
      state: bank ? "succeeded" : "processing", gatewayReference: bank ? input.bankReference : null, processedAt: bank ? new Date() : null,
    }).returning();
    return { payment, refund: refund! };
  });
  if ("error" in saved) return { ok: false, error: saved.error ?? "Please try again." };
  const { payment, refund } = saved;
  await audit({
    actorId: actor.id, action: "refund.started", entityType: "booking", entityId: payment.bookingId,
    after: { refund: refund.id, payment: payment.id, amount: refund.amount, method: refund.method, reason: refund.reason }, ip,
  });
  if (refund.method === "bank_transfer") {
    await afterRefundChange(refund);
    return { ok: true };
  }
  return sendRefund(refund, payment);
}

async function sendRefund(refund: Refund, payment: Payment): Promise<Result<{ note?: string }>> {
  if (payment.gateway === "demo") {
    const [done] = await getDb().update(refunds).set({ state: "succeeded", gatewayReference: `demo_re_${refund.id}`, processedAt: new Date() })
      .where(and(eq(refunds.id, refund.id), inArray(refunds.state, REFUND_FROM))).returning();
    if (done) await afterRefundChange(done);
    return { ok: true, note: "Demo payment: refunded straight away, no money moved." };
  }
  const stripe = getStripe();
  if (!stripe) return { ok: true, note: "Stripe is not set up here, so the refund waits as Processing." };
  try {
    const answer = await stripe.refunds.create({
      payment_intent: payment.gatewayReference!,
      amount: refund.amount,
      reason: "requested_by_customer",
      metadata: { refund_id: refund.id, payment_id: payment.id },
    }, { idempotencyKey: `refund-${refund.id}` });
    const after = await applyRefund(refund, answer);
    if (after.state === "failed") return { ok: false, error: `Stripe could not refund this: ${after.failureReason ?? "no reason given"}. Pay it by bank transfer and record that here.` };
    return { ok: true, note: after.state === "processing" ? "Stripe accepted the refund. It shows as Processing until the bank confirms; FPX can take some weeks." : undefined };
  } catch (error) {
    console.error(`[payments] Refund ${refund.id}:`, stripeMessage(error));
    if (noAnswer(error)) return { ok: true, note: "Stripe did not answer. The refund stays Processing; press Check with Stripe in a few minutes. It will not be refunded twice." };
    const reason = stripeMessage(error).slice(0, 500);
    await getDb().update(refunds).set({ state: "failed", failureReason: reason }).where(and(eq(refunds.id, refund.id), inArray(refunds.state, REFUND_FROM)));
    await audit({ actorId: null, action: "refund.failed", entityType: "booking", entityId: payment.bookingId, after: { refund: refund.id, reason } });
    return { ok: false, error: `Stripe refused the refund: ${reason} If the payment is too old for Stripe, pay it by bank transfer and record that here.` };
  }
}

async function applyRefund(row: Refund, answer: Stripe.Refund): Promise<Refund> {
  const next = refundState(answer.status);
  const [changed] = await getDb().update(refunds).set({
    state: next,
    gatewayReference: answer.id,
    failureReason: next === "failed" ? (answer.failure_reason ?? "Stripe could not refund it.") : null,
    processedAt: next === "processing" ? null : new Date(),
  }).where(and(eq(refunds.id, row.id), inArray(refunds.state, REFUND_FROM))).returning();
  if (!changed) {
    const [now] = await getDb().select().from(refunds).where(eq(refunds.id, row.id));
    return now ?? row;
  }
  if (changed.state !== row.state) await afterRefundChange(changed);
  return changed;
}

async function afterRefundChange(refund: Refund) {
  const [payment] = await getDb().select().from(payments).where(eq(payments.id, refund.paymentId));
  if (!payment) return;
  if (refund.state !== "processing") {
    await audit({ actorId: null, action: `refund.${refund.state}`, entityType: "booking", entityId: payment.bookingId, after: { refund: refund.id, amount: refund.amount } });
  }
  if (refund.state !== "succeeded") return;
  await recomputePaymentStatus(payment.bookingId, null);
  const [booking] = await getDb().select().from(bookings).where(eq(bookings.id, payment.bookingId));
  if (!booking) return;
  await mail({
    to: booking.contactEmail,
    subject: `Refund for ${booking.reference}`,
    text: refund.method === "bank_transfer"
      ? `Hello ${booking.contactName},\n\nWe refunded ${formatMoney(refund.amount, payment.currency)} for booking ${booking.reference} by bank transfer.\n\nDetails: ${bookingLink(booking.reference)}`
      : `Hello ${booking.contactName},\n\nWe refunded ${formatMoney(refund.amount, payment.currency)} for booking ${booking.reference} to the card or account you paid with. Your bank may take a few days to show it.\n\nDetails: ${bookingLink(booking.reference)}`,
  });
}

/** For refund webhooks: fetches the refund from Stripe and records it. Refunds made in the Stripe dashboard are added too. */
async function syncRefundFromStripe(stripeRefundId: string): Promise<Refund | null> {
  const stripe = getStripe();
  if (!stripe) return null;
  const answer = await stripe.refunds.retrieve(stripeRefundId);
  const db = getDb();
  const ourId = answer.metadata?.refund_id;
  const [row] = await db.select().from(refunds).where(or(
    and(eq(refunds.method, "gateway"), eq(refunds.gatewayReference, answer.id)),
    ourId && /^[0-9a-f-]{36}$/i.test(ourId) ? eq(refunds.id, ourId) : undefined,
  ));
  if (row) return applyRefund(row, answer);

  const intentId = typeof answer.payment_intent === "string" ? answer.payment_intent : answer.payment_intent?.id;
  const [payment] = intentId ? await db.select().from(payments).where(and(eq(payments.gateway, "stripe"), eq(payments.gatewayReference, intentId))) : [];
  if (!payment) return null;
  const state = refundState(answer.status);
  const [added] = await db.insert(refunds).values({
    paymentId: payment.id, amount: answer.amount, method: "gateway", reason: "Made in the Stripe dashboard", gatewayReference: answer.id, state,
    failureReason: state === "failed" ? (answer.failure_reason ?? null) : null, processedAt: state === "processing" ? null : new Date(),
  }).onConflictDoNothing().returning();
  if (added) await afterRefundChange(added);
  return added ?? null;
}

/** Staff "Check with Stripe" on a refund that has stayed Processing. */
export async function checkRefund(refundId: string): Promise<Result> {
  const db = getDb();
  const [row] = await db.select().from(refunds).where(eq(refunds.id, refundId));
  if (!row) return { ok: false, error: "Refund not found." };
  if (row.method !== "gateway" || !REFUND_FROM.includes(row.state)) return { ok: true };
  if (row.gatewayReference) {
    await syncRefundFromStripe(row.gatewayReference);
    return { ok: true };
  }
  const [payment] = await db.select().from(payments).where(eq(payments.id, row.paymentId));
  if (!payment) return { ok: false, error: "Payment not found." };
  // Not known whether Stripe got it. Sending it again with the same idempotency key is safe for 24 hours.
  if (Date.now() - row.createdAt.getTime() < 23 * 3600_000) {
    const sent = await sendRefund(row, payment);
    return sent.ok ? { ok: true } : sent;
  }
  return { ok: false, error: "Look this refund up in the Stripe dashboard. It is over a day old, so it is not sent again automatically." };
}

// ---------- Staff checks ----------

/** Staff "Check with Stripe" on a payment, and the scheduled check for missed webhooks. */
export async function checkPayment(paymentId: string): Promise<Result<{ state: Payment["state"] }>> {
  const [row] = await getDb().select().from(payments).where(eq(payments.id, paymentId));
  if (!row) return { ok: false, error: "Payment not found." };
  if (row.state === "created" && !row.checkoutSessionId && Date.now() - row.createdAt.getTime() > (PAGE_MINUTES + 5) * 60_000) {
    // The page was never opened (Stripe did not answer when it was made), so nobody could have paid.
    await closePayment(row, "The payment page was never opened.");
  }
  const after = await syncPayment(paymentId);
  return { ok: true, state: after.state };
}

/** Run every few minutes by the hosting scheduler: catches anything a lost webhook missed. */
export async function checkStalePayments(limit = 50) {
  const db = getDb();
  const cutoff = new Date(Date.now() - 10 * 60_000);
  // Every open payment page is asked about, oldest check first. One that was never made waits a while first.
  const stale = await db.select({ id: payments.id }).from(payments)
    .where(and(inArray(payments.state, [...OPEN]), or(isNotNull(payments.checkoutSessionId), lt(payments.createdAt, cutoff))))
    .orderBy(payments.updatedAt).limit(limit);
  const waiting = await db.select({ id: refunds.id }).from(refunds)
    .where(and(eq(refunds.method, "gateway"), eq(refunds.state, "processing"), lt(refunds.updatedAt, cutoff))).orderBy(refunds.updatedAt).limit(limit);
  for (const p of stale) {
    await db.update(payments).set({ updatedAt: new Date() }).where(eq(payments.id, p.id));
    await checkPayment(p.id).catch((e) => console.error("[payments] check:", stripeMessage(e)));
  }
  for (const r of waiting) {
    await getDb().update(refunds).set({ updatedAt: new Date() }).where(eq(refunds.id, r.id));
    await checkRefund(r.id).catch((e) => console.error("[payments] refund check:", stripeMessage(e)));
  }
  return { payments: stale.length, refunds: waiting.length };
}

// ---------- Read ----------

export async function listBookingPayments(bookingId: string) {
  const db = getDb();
  const rows = await db.select().from(payments).where(eq(payments.bookingId, bookingId)).orderBy(desc(payments.createdAt));
  const backs = rows.length ? await db.select().from(refunds).where(inArray(refunds.paymentId, rows.map((r) => r.id))).orderBy(desc(refunds.createdAt)) : [];
  return rows.map((p) => ({ ...p, refunds: backs.filter((r) => r.paymentId === p.id) }));
}
export type BookingPayment = Awaited<ReturnType<typeof listBookingPayments>>[number];

export async function listPayments(filter: { state: string; page: number; pageSize: number }) {
  const states = ["created", "pending", "succeeded", "failed", "expired"] as const;
  const state = states.find((s) => s === filter.state);
  const rows = await getDb().select({
    id: payments.id, purpose: payments.purpose, state: payments.state, amount: payments.amount, currency: payments.currency,
    method: payments.method, createdAt: payments.createdAt, paidAt: payments.paidAt, reference: bookings.reference, contactName: bookings.contactName,
    refunded: sql<string>`(select coalesce(sum(${refunds.amount}), 0) from ${refunds} where ${refunds.paymentId} = ${payments.id} and ${refunds.state} = 'succeeded')`,
  }).from(payments).innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .where(state ? eq(payments.state, state) : undefined).orderBy(desc(payments.createdAt))
    .limit(filter.pageSize + 1).offset((filter.page - 1) * filter.pageSize);
  return { rows: rows.slice(0, filter.pageSize).map((r) => ({ ...r, refunded: Number(r.refunded) })), hasMore: rows.length > filter.pageSize };
}

/** Bookings that need a refund decision: paid more than the total, or paid after being closed. */
export function overpaidBy(booking: Booking, options: PayOptions) {
  const kept = options.paid - options.refunded;
  if (booking.status === "cancelled" || booking.status === "failed") return Math.max(0, kept);
  return Math.max(0, kept - booking.totalAmount);
}
