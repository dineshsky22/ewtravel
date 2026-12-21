// The one shape every supplier connection has, so the booking engine does not care who the supplier is.
import type { products, suppliers } from "@/db/schema";

export type Product = typeof products.$inferSelect;
export type Supplier = typeof suppliers.$inferSelect;

export type PriceRequest = { product: Product; supplier: Supplier | null; quantity: number; startsOn: string };
export type PriceAnswer = { ok: true; unitAmount: number } | { ok: false; reason: "sold_out" | "unavailable" };

export type FulfilRequest = {
  bookingReference: string;
  /** Send this to the supplier as its idempotency key, so a repeat cannot book twice. */
  itemId: string;
  productId: string | null;
  quantity: number;
  startsAt: Date | null;
  contactName: string;
  travellers: string[];
};
/** `requested` means a person still has to confirm it with the supplier. */
export type FulfilAnswer = { status: "requested" | "confirmed" | "issued" | "failed"; supplierReference?: string };

export type SupplierConnection = {
  checkPrice(request: PriceRequest): Promise<PriceAnswer>;
  fulfil(request: FulfilRequest): Promise<FulfilAnswer>;
};
