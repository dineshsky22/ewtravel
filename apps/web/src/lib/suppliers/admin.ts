// The staff side of suppliers: who EW Travel buys from, how each one is connected, and who to call.
// API keys never go here: they are environment secrets. `settings` holds only the adapter name and notes.
import "server-only";
import { asc, count, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { bookingItems, products, suppliers } from "@/db/schema";
import { audit } from "@/lib/audit";
import { checkEmail, checkPhone, isUuid, text, type FieldErrors } from "@/lib/validate";

export const CONNECTIONS = [
  ["manual", "Manual: staff confirm each booking with the supplier"],
  ["api", "Online (API): bookings go to the supplier's system"],
  ["affiliate", "Affiliate: the customer books on the supplier's site"],
] as const;
export const PRODUCT_TYPES = [
  ["flight", "Flights"], ["hotel", "Hotels"], ["package", "Packages"], ["activity", "Activities"], ["transport", "Transport"],
] as const;

type Connection = (typeof CONNECTIONS)[number][0];
type ProductType = (typeof PRODUCT_TYPES)[number][0];
export type SupplierInput = {
  name: string; connection: Connection; productTypes: ProductType[]; contactName: string | null; contactEmail: string | null;
  contactPhone: string | null; settings: { adapter?: string; notes?: string }; isActive: boolean;
};

export function readSupplierForm(form: FormData) {
  const errors: FieldErrors = {};
  const name = text(form.get("name")).replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 120) errors.name = "Enter the supplier's name, up to 120 characters.";
  const connection = text(form.get("connection"));
  if (!CONNECTIONS.some(([k]) => k === connection)) errors.connection = "Choose how the supplier is connected.";
  const productTypes = [...new Set(form.getAll("productTypes").map(String))].filter((t): t is ProductType => PRODUCT_TYPES.some(([k]) => k === t));
  if (!productTypes.length) errors.productTypes = "Choose what they supply.";
  const contactName = text(form.get("contactName")).slice(0, 120) || null;
  const emailText = text(form.get("contactEmail"));
  const contactEmail = emailText ? checkEmail(emailText, errors, "contactEmail") : null;
  const contactPhone = checkPhone(form.get("contactPhone"), errors, "contactPhone");
  const adapter = text(form.get("adapter"));
  if (adapter && !/^[a-z0-9_-]{2,40}$/.test(adapter)) errors.adapter = "Use the adapter's short name, in lower case, for example \"test\".";
  if (connection === "api" && !adapter) errors.adapter = "An online supplier needs the name of its adapter.";
  const notes = text(form.get("notes")).slice(0, 2000);
  const isActive = form.get("isActive") === "on";
  const values = { name, connection, contactName: contactName ?? "", contactEmail: emailText, contactPhone: text(form.get("contactPhone")), adapter, notes, isActive: isActive ? "on" : "", productTypes: productTypes.join(",") };
  const settings = { ...(adapter && connection === "api" ? { adapter } : {}), ...(notes ? { notes } : {}) };
  return { errors, values, input: { name, connection: connection as Connection, productTypes, contactName, contactEmail, contactPhone, settings, isActive } satisfies SupplierInput };
}

export async function listSuppliers() {
  const db = getDb();
  const used = db.select({ supplierId: products.supplierId, n: count().as("n") }).from(products).groupBy(products.supplierId).as("p");
  const sold = db.select({ supplierId: bookingItems.supplierId, n: count().as("b") }).from(bookingItems).groupBy(bookingItems.supplierId).as("b");
  return db.select({ supplier: suppliers, products: used.n, bookings: sold.n }).from(suppliers)
    .leftJoin(used, eq(used.supplierId, suppliers.id)).leftJoin(sold, eq(sold.supplierId, suppliers.id)).orderBy(asc(suppliers.name));
}

export async function getSupplier(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await getDb().select().from(suppliers).where(eq(suppliers.id, id));
  return row ?? null;
}

export async function saveSupplier(id: string | null, input: SupplierInput, actorId: string, ip: string | null) {
  const db = getDb();
  if (!id) {
    const [row] = await db.insert(suppliers).values(input).returning({ id: suppliers.id });
    await audit({ actorId, action: "supplier.create", entityType: "supplier", entityId: row!.id, after: input, ip });
    return { ok: true as const, id: row!.id };
  }
  const [before] = await db.select().from(suppliers).where(eq(suppliers.id, id));
  if (!before) return { ok: false as const, error: "This supplier no longer exists." };
  await db.update(suppliers).set(input).where(eq(suppliers.id, id));
  await audit({ actorId, action: "supplier.update", entityType: "supplier", entityId: id, before, after: input, ip });
  return { ok: true as const, id };
}
