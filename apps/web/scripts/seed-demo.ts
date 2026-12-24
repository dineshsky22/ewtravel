// Test suppliers and products for development, one of each supplier connection, and sample holiday packages. Refuses to run on a real database server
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

const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const SAMPLE = "Sample package for the demo site. Prices and dates are examples.";

/** EW Travel's own holiday packages (no supplier: staff confirm them by hand). */
const PACKAGES = [
  {
    slug: "bali-island-escape", mode: "book_now" as const, featured: true,
    en: { title: "Bali Island Escape, 5 days 4 nights", summary: "Ubud rice terraces, Uluwatu sunsets and a beach villa in Seminyak.", description: `Slow down in Bali with a mix of culture and beach time. Return flights are not included, so you can fly from any city.\n\n${SAMPLE}` },
    ms: { title: "Percutian Pulau Bali, 5 hari 4 malam", summary: "Sawah padi Ubud, matahari terbenam Uluwatu dan vila pantai di Seminyak." },
    details: {
      category: "beach", destination: "Bali, Indonesia", days: 5, nights: 4, unit: "person", depositPercent: 30, balanceDaysBefore: 21,
      itinerary: [
        { title: "Day 1: Arrive in Bali", text: "Airport pick-up and transfer to Seminyak. Free evening on the beach." },
        { title: "Day 2: Ubud culture day", text: "Tegallalang rice terraces, Ubud market and the Monkey Forest. Lunch with a view of the valley." },
        { title: "Day 3: Free day", text: "Relax at the villa pool, or add a spa or surf lesson." },
        { title: "Day 4: Uluwatu sunset", text: "Uluwatu temple on the cliffs, Kecak fire dance and seafood dinner at Jimbaran Bay." },
        { title: "Day 5: Depart", text: "Breakfast and transfer to the airport." },
      ],
      inclusions: ["4 nights in a pool villa", "Daily breakfast", "Airport transfers", "Ubud and Uluwatu tours with a guide", "Jimbaran seafood dinner"],
      exclusions: ["Flights", "Travel insurance", "Lunches and dinners not listed", "Tips"],
      priceTypes: [{ key: "adult-twin-sharing", label: "Adult, twin sharing", amount: 249000 }, { key: "child-with-bed", label: "Child 2 to 11, with bed", amount: 189000 }, { key: "single-room", label: "Adult, single room", amount: 339000 }],
      cancellationPolicy: "Free cancellation up to 30 days before departure. After that the deposit is not refunded.",
    },
  },
  {
    slug: "tokyo-kyoto-discovery", mode: "book_now" as const, featured: true,
    en: { title: "Tokyo and Kyoto Discovery, 7 days 6 nights", summary: "Shibuya, Mount Fuji and Kyoto's temples, with the bullet train in between.", description: `A first trip to Japan with the highlights covered and time to explore on your own.\n\n${SAMPLE}` },
    ms: { title: "Penerokaan Tokyo dan Kyoto, 7 hari 6 malam", summary: "Shibuya, Gunung Fuji dan kuil Kyoto, dengan kereta api peluru." },
    details: {
      category: "city", destination: "Tokyo and Kyoto, Japan", days: 7, nights: 6, unit: "person", depositPercent: 25, balanceDaysBefore: 30,
      itinerary: [
        { title: "Day 1: Arrive in Tokyo", text: "Meet your guide at Narita and transfer to your hotel in Shinjuku." },
        { title: "Day 2: Tokyo city tour", text: "Asakusa, Meiji shrine, Harajuku and the Shibuya crossing." },
        { title: "Day 3: Mount Fuji and Hakone", text: "Lake Ashi cruise and the Hakone ropeway, weather permitting." },
        { title: "Day 4: Bullet train to Kyoto", text: "Shinkansen to Kyoto. Evening walk in Gion." },
        { title: "Day 5: Kyoto temples", text: "Fushimi Inari, Kiyomizu-dera and the Arashiyama bamboo grove." },
        { title: "Day 6: Nara day trip", text: "Todai-ji temple and the deer park. Free evening." },
        { title: "Day 7: Depart", text: "Transfer to Kansai airport." },
      ],
      inclusions: ["6 nights in 4-star hotels", "Daily breakfast", "Bullet train Tokyo to Kyoto", "Guided tours on days 2, 3 and 5", "Airport transfers"],
      exclusions: ["Flights", "Japan visa fees", "Travel insurance", "Meals not listed"],
      priceTypes: [{ key: "adult-twin-sharing", label: "Adult, twin sharing", amount: 698000 }, { key: "child-with-bed", label: "Child 2 to 11, with bed", amount: 559000 }, { key: "single-room", label: "Adult, single room", amount: 869000 }],
      departures: [day(35), day(63), day(91), day(126)],
      cancellationPolicy: "Cancel up to 45 days before departure for a refund less the deposit. No refund after that.",
    },
  },
  {
    slug: "langkawi-family-fun", mode: "book_now" as const, featured: false,
    en: { title: "Langkawi Family Fun, 4 days 3 nights", summary: "Cable car, island hopping and a beach resort with a kids' club.", description: `An easy island holiday for the whole family, close to home.\n\n${SAMPLE}` },
    ms: { title: "Keseronokan Keluarga Langkawi, 4 hari 3 malam", summary: "Kereta kabel, lawatan pulau dan resort pantai dengan kelab kanak-kanak." },
    details: {
      category: "family", destination: "Langkawi, Malaysia", days: 4, nights: 3, unit: "person", depositPercent: 20, balanceDaysBefore: 14,
      itinerary: [
        { title: "Day 1: Arrive in Langkawi", text: "Airport pick-up and check-in at the beach resort." },
        { title: "Day 2: Island hopping", text: "Pregnant Maiden Lake, eagle feeding and Beras Basah island." },
        { title: "Day 3: SkyCab and SkyBridge", text: "Cable car up Mount Mat Cincang and the curved SkyBridge." },
        { title: "Day 4: Depart", text: "Breakfast and airport transfer." },
      ],
      inclusions: ["3 nights at a beach resort", "Daily breakfast", "Island hopping tour", "SkyCab tickets", "Airport transfers"],
      exclusions: ["Flights", "Lunches and dinners", "Personal expenses"],
      priceTypes: [{ key: "adult-twin-sharing", label: "Adult, twin sharing", amount: 129000 }, { key: "child-with-bed", label: "Child 2 to 11, with bed", amount: 89000 }, { key: "child-no-bed", label: "Child 2 to 11, no bed", amount: 59000 }],
      cancellationPolicy: "Free cancellation up to 14 days before arrival.",
    },
  },
  {
    slug: "umrah-premium-12-days", mode: "quote" as const, featured: true,
    en: { title: "Premium Umrah, 12 days 10 nights", summary: "Hotels close to the Haramain, a Malaysian mutawwif and full ground arrangements.", description: `Prices depend on the season, the hotels and the room sharing. Ask for a quotation for your group.\n\n${SAMPLE}` },
    ms: { title: "Umrah Premium, 12 hari 10 malam", summary: "Hotel berhampiran Haramain, mutawwif Malaysia dan urusan darat lengkap." },
    details: {
      category: "pilgrimage", destination: "Makkah and Madinah, Saudi Arabia", days: 12, nights: 10, unit: "person",
      itinerary: [
        { title: "Days 1 to 5: Madinah", text: "Ziarah of Masjid Nabawi, Quba mosque and Uhud." },
        { title: "Day 6: To Makkah", text: "Miqat at Bir Ali, then Umrah with your mutawwif." },
        { title: "Days 7 to 11: Makkah", text: "Ibadah at Masjidil Haram, with ziarah to Jabal Thur, Arafah and Mina." },
        { title: "Day 12: Return", text: "Transfer to Jeddah airport." },
      ],
      inclusions: ["10 nights in hotels near the Haramain", "Full board", "Umrah visa", "Malaysian mutawwif", "Ziarah tours", "Air-conditioned coach"],
      exclusions: ["Flights (quoted separately)", "Personal expenses"],
      cancellationPolicy: "Given with the quotation.",
    },
  },
  {
    slug: "kinabalu-adventure", mode: "enquire" as const, featured: false,
    en: { title: "Mount Kinabalu Adventure, 5 days 4 nights", summary: "Climb Malaysia's highest peak with licensed guides, then rest in Kota Kinabalu.", description: `Climbing permits are limited, so send us your dates and we check them for you.\n\n${SAMPLE}` },
    ms: { title: "Pengembaraan Gunung Kinabalu, 5 hari 4 malam", summary: "Daki puncak tertinggi Malaysia bersama malim gunung berlesen." },
    details: {
      category: "nature", destination: "Sabah, Malaysia", days: 5, nights: 4, unit: "person",
      itinerary: [
        { title: "Day 1: Kota Kinabalu", text: "Arrive and check in. Briefing in the evening." },
        { title: "Day 2: Climb to Laban Rata", text: "Start at Timpohon gate and climb to the mountain hut." },
        { title: "Day 3: Summit and descend", text: "Leave at 2am for sunrise at Low's Peak, then walk down." },
        { title: "Day 4: Island day", text: "Rest on Manukan island in the Tunku Abdul Rahman marine park." },
        { title: "Day 5: Depart", text: "Transfer to the airport." },
      ],
      inclusions: ["Climbing permit and insurance", "Licensed mountain guide", "1 night at Laban Rata", "3 nights in Kota Kinabalu", "Meals on the mountain"],
      exclusions: ["Flights", "Porter fees", "Meals in Kota Kinabalu"],
    },
  },
];

try {
  for (const p of PACKAGES) {
    const lowest = p.details.priceTypes?.length ? Math.min(...p.details.priceTypes.map((x) => x.amount)) : null;
    const values = { slug: p.slug, type: "package" as const, status: "published" as const, bookingMode: p.mode, priceFrom: lowest, details: p.details, isFeatured: p.featured };
    const [product] = await db.insert(products).values(values).onConflictDoNothing().returning({ id: products.id });
    if (product) {
      await db.insert(productTranslations).values([{ productId: product.id, locale: "en", ...p.en }, { productId: product.id, locale: "ms", ...p.ms }]);
    } else await db.update(products).set({ details: p.details, priceFrom: lowest, bookingMode: p.mode }).where(eq(products.slug, p.slug));
    console.log(`${product ? "Added" : "Updated"}: ${p.slug}`);
  }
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
