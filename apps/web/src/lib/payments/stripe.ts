// The Stripe connection. Customers pay on Stripe's own page (Checkout), so card details never reach this server.
import "server-only";
import Stripe from "stripe";

let client: Stripe | null | undefined;

/**
 * Null until STRIPE_SECRET_KEY is set. A live key is refused unless ALLOW_LIVE_PAYMENTS=true,
 * so a test setup can never take real money by mistake.
 */
export function getStripe(): Stripe | null {
  if (client !== undefined) return client;
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return (client = null);
  if (!key.startsWith("sk_test_") && !key.startsWith("rk_test_") && process.env.ALLOW_LIVE_PAYMENTS !== "true") {
    throw new Error("STRIPE_SECRET_KEY is a live key. Set ALLOW_LIVE_PAYMENTS=true only when the site goes live.");
  }
  // STRIPE_API_URL points at a local copy of the Stripe API for automated tests. Never in production.
  const api = process.env.STRIPE_API_URL ? new URL(process.env.STRIPE_API_URL) : null;
  if (api && process.env.NODE_ENV === "production" && process.env.ALLOW_TEST_GATEWAY !== "true") {
    throw new Error("STRIPE_API_URL is for tests only.");
  }
  client = new Stripe(key, {
    // Retries reuse the same idempotency key, so a retried request cannot charge twice.
    maxNetworkRetries: 2,
    timeout: Number(process.env.STRIPE_TIMEOUT_MS) || 20_000,
    telemetry: false,
    ...(api ? { host: api.hostname, port: api.port, protocol: api.protocol === "http:" ? "http" : "https" } : {}),
  });
  return client;
}

/**
 * The demo gateway: when DEMO_PAYMENTS=true and Stripe is not set up, customers "pay" on a page of this site
 * and no money moves. For the demo website only.
 */
export const demoPayments = () => process.env.DEMO_PAYMENTS === "true" && !process.env.STRIPE_SECRET_KEY;

export function webhookSecret(): string | null {
  return process.env.STRIPE_WEBHOOK_SECRET?.trim() || null;
}

/** Card, FPX and GrabPay by default. Stripe shows only those also switched on in the Stripe dashboard. */
export function allowedMethods(): string[] {
  return (process.env.STRIPE_PAYMENT_METHODS ?? "card,fpx,grabpay").split(",").map((m) => m.trim()).filter(Boolean);
}

/** Stripe's smallest MYR payment is RM 2.00. */
export const MIN_PAYMENT = 200;
/** How long a payment page stays open. */
export const PAGE_MINUTES = 60;
/** A payment whose page could not be made (Stripe did not answer) is tried again with the same key for this long. */
export const REUSE_MINUTES = 25;
