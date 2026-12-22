// Stripe calls this after a payment or refund changes. In the Stripe dashboard, add this address as a webhook
// endpoint with the events: checkout.session.completed, checkout.session.async_payment_succeeded,
// checkout.session.async_payment_failed, checkout.session.expired, refund.created, refund.updated, refund.failed.
import { and, eq } from "drizzle-orm";
import type Stripe from "stripe";
import { getDb } from "@/db/client";
import { paymentEvents } from "@/db/schema";
import { handleEvent } from "@/lib/payments/service";
import { getStripe, webhookSecret } from "@/lib/payments/stripe";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = webhookSecret();
  if (!stripe || !secret) return Response.json({ error: "Payments are not set up." }, { status: 503 });

  // The signature proves the message came from Stripe. It is checked on the exact bytes received.
  const body = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return Response.json({ error: "Invalid signature." }, { status: 400 });
  }

  // Each event is recorded once. A repeat of an event already handled changes nothing.
  const db = getDb();
  const where = and(eq(paymentEvents.gateway, "stripe"), eq(paymentEvents.eventId, event.id));
  await db.insert(paymentEvents).values({
    gateway: "stripe",
    eventId: event.id,
    // Only what is needed to trace it. The full details stay in Stripe.
    payload: { type: event.type, object: (event.data.object as { id?: string }).id ?? null, created: event.created, livemode: event.livemode },
  }).onConflictDoNothing();
  const [row] = await db.select().from(paymentEvents).where(where);
  if (row?.processedAt) return Response.json({ received: true, duplicate: true });

  try {
    const { paymentId } = await handleEvent(event);
    await db.update(paymentEvents).set({ processedAt: new Date(), paymentId }).where(where);
    return Response.json({ received: true });
  } catch (error) {
    // Stripe sends the event again later, for up to three days.
    console.error(`[webhook] ${event.type} ${event.id}:`, error instanceof Error ? error.message : error);
    return Response.json({ error: "Not processed, send again." }, { status: 500 });
  }
}
