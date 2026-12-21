// A pretend API supplier for development, so the whole booking flow can run before a real supplier account exists.
import type { SupplierConnection } from "./types";

export const testAdapter: SupplierConnection = {
  async checkPrice({ product, quantity }) {
    if (quantity > 10) return { ok: false, reason: "sold_out" };
    return product.priceFrom === null ? { ok: false, reason: "unavailable" } : { ok: true, unitAmount: product.priceFrom };
  },
  async fulfil({ itemId }) {
    return { status: "issued", supplierReference: `TEST-${itemId.slice(0, 8).toUpperCase()}` };
  },
};
