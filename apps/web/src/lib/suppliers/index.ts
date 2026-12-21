// Picks the connection for a supplier: manual (staff confirm by hand), affiliate (the customer books on
// the partner's site) or api (an adapter below). A new API supplier needs one adapter file and one line in ADAPTERS.
import "server-only";
import { testAdapter } from "./test-adapter";
import type { Supplier, SupplierConnection } from "./types";

const manual: SupplierConnection = {
  async checkPrice({ product }) {
    return product.priceFrom === null ? { ok: false, reason: "unavailable" } : { ok: true, unitAmount: product.priceFrom };
  },
  async fulfil() {
    return { status: "requested" };
  },
};

/** Affiliate products are sold on the partner's website, so they never become an EW Travel booking. */
const unavailable: SupplierConnection = {
  async checkPrice() {
    return { ok: false, reason: "unavailable" };
  },
  async fulfil() {
    return { status: "failed" };
  },
};

const ADAPTERS: Record<string, SupplierConnection> = {
  ...(process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_SUPPLIER === "true" ? { test: testAdapter } : {}),
};

/** `suppliers.settings.adapter` names the adapter of an API supplier. A product without a supplier is EW Travel's own. */
export function connectionFor(supplier: Supplier | null): SupplierConnection {
  if (!supplier) return manual;
  if (!supplier.isActive || supplier.connection === "affiliate") return unavailable;
  if (supplier.connection === "manual") return manual;
  const name = (supplier.settings as { adapter?: unknown }).adapter;
  return (typeof name === "string" && Object.hasOwn(ADAPTERS, name) ? ADAPTERS[name] : undefined) ?? unavailable;
}
