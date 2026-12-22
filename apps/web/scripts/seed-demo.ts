// Test suppliers and products for development, one of each supplier connection. Refuses to run on a real database server
// unless ALLOW_DEMO_DATA=true. Safe to run again: it skips what is already there.
import { eq } from "drizzle-orm";
import { openDb, schema } from "./db.ts";

if (!process.env.DATABASE_URL?.startsWith("pglite://") && process.env.ALLOW_DEMO_DATA !== "true") {
  console.error("Demo data is for the local database only. Set ALLOW_DEMO_DATA=true to add it to a test server.");
  process.exit(1);
}
const { db, close } = await openDb();
const { suppliers, products, productTranslations } = schema;

const DEMO = [
  {
    supplier: { name: "Test supplier (API)", connection: "api" as const, settings: { adapter: "test" } }, slug: "test-langkawi-package", type: "package" as const, price: 89900,
    en: "TEST Langkawi 3 days 2 nights", ms: "UJIAN Langkawi 3 hari 2 malam", details: { unit: "person", inclusions: ["2 nights hotel", "Daily breakfast", "Island hopping tour"], cancellationPolicy: "Test policy: free cancellation up to 7 days before.", depositPercent: 20, balanceDaysBefore: 30 },
  },
  {
    supplier: { name: "Test supplier (manual)", connection: "manual" as const, settings: {} }, slug: "test-klia-transfer", type: "transport" as const, price: 12000,
    en: "TEST KLIA to city transfer", ms: "UJIAN Pemindahan KLIA ke bandar", details: { unit: "vehicle", inclusions: ["Private car for up to 4 people"], cancellationPolicy: "Test policy: free cancellation up to 24 hours before." },
  },
  {
    supplier: { name: "Test partner (affiliate)", connection: "affiliate" as const, settings: {} }, slug: "test-partner-activity", type: "activity" as const, price: 5500,
    en: "TEST partner theme park ticket", ms: "UJIAN tiket taman tema rakan kongsi", details: { unit: "person", affiliateUrl: "https://example.com/" },
  },
];

try {
  for (const d of DEMO) {
    let [supplier] = await db.select({ id: suppliers.id }).from(suppliers).where(eq(suppliers.name, d.supplier.name));
    supplier ??= (await db.insert(suppliers).values({ ...d.supplier, productTypes: [d.type] }).returning({ id: suppliers.id }))[0];
    const [product] = await db.insert(products)
      .values({ slug: d.slug, type: d.type, status: "published", supplierId: supplier!.id, priceFrom: d.price, details: d.details, isFeatured: true })
      .onConflictDoNothing().returning({ id: products.id });
    if (product) {
      await db.insert(productTranslations).values([{ productId: product.id, locale: "en", title: d.en }, { productId: product.id, locale: "ms", title: d.ms }]);
    }
    // Keeps demo settings (such as the deposit) up to date in a database made by an earlier version.
    else await db.update(products).set({ details: d.details }).where(eq(products.slug, d.slug));
    console.log(`${product ? "Added" : "Updated"}: ${d.slug}`);
  }
} finally {
  await close();
}
