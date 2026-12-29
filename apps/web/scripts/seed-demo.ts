// Test suppliers and products for development, one of each supplier connection, sample holiday packages and a corporate demo. Refuses to run on a real database server
// unless ALLOW_DEMO_DATA=true. Safe to run again: it skips what is already there.
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { and, eq, isNull } from "drizzle-orm";
import { hashPassword, newPassword } from "../src/lib/auth/crypto.ts";
import { newBookingReference, newGroupReference, newQuotationNumber, newTenderReference, newTravelRequestReference } from "../src/lib/bookings/reference.ts";
import { openDb, schema } from "./db.ts";

if (!process.env.DATABASE_URL?.startsWith("pglite://") && process.env.ALLOW_DEMO_DATA !== "true") {
  console.error("Demo data is for the local database only. Set ALLOW_DEMO_DATA=true to add it to a test server.");
  process.exit(1);
}
const { db, close } = await openDb();
const {
  suppliers, products, productTranslations, sosCountries, emergencyContacts, files, storedFiles, contentItems, users, organisations, organisationMembers,
  approvalSteps, travelRequests, approvals, quotations, quotationVersions, bookings, bookingItems, tenders, travelGroups, groupMembers,
} = schema;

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
  {
    slug: "maldives-overwater-escape", mode: "book_now" as const, featured: true,
    en: { title: "Maldives Overwater Escape, 5 days 4 nights", summary: "An overwater villa, reef snorkelling and sunset dinners on the sand.", description: `Our honeymoon favourite: a villa over the lagoon, a seaplane view and nothing to do but rest.\n\n${SAMPLE}` },
    ms: { title: "Percutian Atas Air Maldives, 5 hari 4 malam", summary: "Vila atas air, snorkel terumbu karang dan makan malam di pantai." },
    details: {
      category: "honeymoon", destination: "Maldives", days: 5, nights: 4, unit: "person", depositPercent: 30, balanceDaysBefore: 30,
      itinerary: [
        { title: "Day 1: Arrive in Malé", text: "Speedboat transfer to the resort and welcome drink." },
        { title: "Day 2: Reef day", text: "Guided snorkelling on the house reef, then a spa hour." },
        { title: "Day 3: Sandbank picnic", text: "Boat to a private sandbank for lunch and swimming." },
        { title: "Day 4: Sunset cruise", text: "Dolphin-watching cruise and a dinner on the beach." },
        { title: "Day 5: Depart", text: "Breakfast in the villa and transfer to Malé." },
      ],
      inclusions: ["4 nights in an overwater villa", "Half board", "Speedboat transfers", "Sunset dolphin cruise", "Beach dinner for two"],
      exclusions: ["Flights", "Green tax", "Travel insurance"],
      priceTypes: [{ key: "adult-twin-sharing", label: "Adult, twin sharing", amount: 689000 }, { key: "single-room", label: "Adult, single villa", amount: 1129000 }],
      cancellationPolicy: "Free cancellation up to 45 days before departure. After that the deposit is not refunded.",
    },
  },
  {
    slug: "singapore-city-break", mode: "book_now" as const, featured: true,
    en: { title: "Singapore City Break, 3 days 2 nights", summary: "Marina Bay, Gardens by the Bay and Sentosa, a short trip from KL.", description: `Easy weekend fun for couples and families, with the city's best sights in one plan.\n\n${SAMPLE}` },
    ms: { title: "Percutian Bandar Singapura, 3 hari 2 malam", summary: "Marina Bay, Gardens by the Bay dan Sentosa, dekat dari KL." },
    details: {
      category: "city", destination: "Singapore", days: 3, nights: 2, unit: "person", depositPercent: 20, balanceDaysBefore: 14,
      itinerary: [
        { title: "Day 1: Marina Bay", text: "Check in, then the Gardens by the Bay light show in the evening." },
        { title: "Day 2: Sentosa", text: "A full day on Sentosa island with cable car tickets." },
        { title: "Day 3: Depart", text: "Breakfast and free time for shopping on Orchard Road." },
      ],
      inclusions: ["2 nights in a 4-star hotel", "Daily breakfast", "Gardens by the Bay tickets", "Sentosa cable car"],
      exclusions: ["Bus or flight to Singapore", "Meals not listed"],
      priceTypes: [{ key: "adult-twin-sharing", label: "Adult, twin sharing", amount: 129000 }, { key: "child-with-bed", label: "Child 2 to 11, with bed", amount: 89000 }],
      cancellationPolicy: "Free cancellation up to 14 days before departure.",
    },
  },
  {
    slug: "phuket-phi-phi-getaway", mode: "book_now" as const, featured: true,
    en: { title: "Phuket and Phi Phi Getaway, 4 days 3 nights", summary: "Turquoise bays, a Phi Phi island tour and Patong nights.", description: `Island hopping by speedboat with time to relax at a beach resort.\n\n${SAMPLE}` },
    ms: { title: "Percutian Phuket dan Phi Phi, 4 hari 3 malam", summary: "Teluk biru, lawatan pulau Phi Phi dan malam di Patong." },
    details: {
      category: "beach", destination: "Phuket, Thailand", days: 4, nights: 3, unit: "person", depositPercent: 25, balanceDaysBefore: 21,
      itinerary: [
        { title: "Day 1: Arrive in Phuket", text: "Airport pick-up and check in at Patong Beach." },
        { title: "Day 2: Phi Phi islands", text: "Speedboat to Maya Bay, Pileh Lagoon and Monkey Beach, with lunch." },
        { title: "Day 3: Old Town and sunset", text: "Phuket Old Town walk and sunset at Promthep Cape." },
        { title: "Day 4: Depart", text: "Breakfast and airport transfer." },
      ],
      inclusions: ["3 nights at a beach resort", "Daily breakfast", "Phi Phi speedboat tour", "Airport transfers"],
      exclusions: ["Flights", "National park fees"],
      priceTypes: [{ key: "adult-twin-sharing", label: "Adult, twin sharing", amount: 159000 }, { key: "child-with-bed", label: "Child 2 to 11, with bed", amount: 119000 }],
      cancellationPolicy: "Free cancellation up to 21 days before departure.",
    },
  },
  {
    slug: "seoul-autumn-colours", mode: "book_now" as const, featured: false,
    en: { title: "Seoul Autumn Colours, 6 days 5 nights", summary: "Palaces, Nami Island and Korean food streets in the autumn leaves.", description: `Seoul at its prettiest, with a Muslim-friendly food guide.\n\n${SAMPLE}` },
    ms: { title: "Warna Musim Luruh Seoul, 6 hari 5 malam", summary: "Istana, Pulau Nami dan jalan makanan Korea pada musim luruh." },
    details: {
      category: "city", destination: "Seoul, South Korea", days: 6, nights: 5, unit: "person", depositPercent: 25, balanceDaysBefore: 30,
      itinerary: [
        { title: "Day 1: Arrive in Seoul", text: "Transfer to Myeongdong and an evening food walk." },
        { title: "Day 2: Palaces", text: "Gyeongbokgung palace in hanbok, then Bukchon village." },
        { title: "Day 3: Nami Island", text: "A day trip to Nami Island and the Garden of Morning Calm." },
        { title: "Day 4: Free day", text: "Shopping in Hongdae or a K-pop dance class." },
        { title: "Day 5: N Seoul Tower", text: "Cable car to the tower and a farewell dinner." },
        { title: "Day 6: Depart", text: "Transfer to Incheon airport." },
      ],
      inclusions: ["5 nights in a city hotel", "Daily breakfast", "Nami Island tour", "Hanbok rental", "Airport transfers"],
      exclusions: ["Flights", "Lunches and dinners not listed"],
      priceTypes: [{ key: "adult-twin-sharing", label: "Adult, twin sharing", amount: 459000 }],
      cancellationPolicy: "Free cancellation up to 30 days before departure.",
    },
  },
  {
    slug: "turkiye-istanbul-cappadocia", mode: "enquire" as const, featured: false,
    en: { title: "Istanbul and Cappadocia, 8 days 7 nights", summary: "The Blue Mosque, the Bosphorus and a sunrise balloon ride.", description: `Tell us your dates and group size and we plan the trip around you.\n\n${SAMPLE}` },
    ms: { title: "Istanbul dan Cappadocia, 8 hari 7 malam", summary: "Masjid Biru, Bosphorus dan menaiki belon ketika matahari terbit." },
    details: {
      category: "city", destination: "Istanbul and Cappadocia, Türkiye", days: 8, nights: 7, unit: "person",
      itinerary: [
        { title: "Days 1 to 3: Istanbul", text: "Blue Mosque, Hagia Sophia, Grand Bazaar and a Bosphorus cruise." },
        { title: "Day 4: Fly to Cappadocia", text: "Domestic flight and check in at a cave hotel." },
        { title: "Day 5: Balloon sunrise", text: "Hot air balloon at sunrise, then the Göreme open-air museum." },
        { title: "Days 6 to 7: Valleys and Konya", text: "Valley walks and a stop in Konya on the way back." },
        { title: "Day 8: Depart", text: "Transfer to the airport." },
      ],
      inclusions: ["7 nights in hotels", "Daily breakfast", "Domestic flight", "Guided tours"],
      exclusions: ["International flights", "Balloon ride (optional extra)"],
    },
  },
];

// Demo photos from public/images (see CREDITS.md there), stored like an image a staff member uploads.
const PHOTOS: Record<string, string> = {
  "bali-island-escape": "bali", "tokyo-kyoto-discovery": "kyoto", "langkawi-family-fun": "langkawi", "umrah-premium-12-days": "makkah",
  "kinabalu-adventure": "kinabalu", "test-langkawi-package": "sunset", "test-klia-transfer": "city", "test-partner-activity": "beach",
  "maldives-overwater-escape": "maldives", "singapore-city-break": "singapore", "phuket-phi-phi-getaway": "phuket", "seoul-autumn-colours": "seoul",
  "turkiye-istanbul-cappadocia": "cappadocia", "langkawi-island-hopping": "islands", "kl-city-night-tour": "kl", "bali-rice-terrace-walk": "bali",
  "langkawi-sunset-cruise": "sunset", "klia-private-transfer": "flight", "kl-genting-day-car": "resort",
};

/** Activities and transfers EW Travel arranges itself: staff confirm them by hand. */
const EXTRAS = [
  { slug: "langkawi-island-hopping", type: "activity" as const, price: 9900, featured: false, en: "Langkawi Island Hopping Tour", ms: "Lawatan Pulau Langkawi", summaryEn: "Pregnant Maiden lake, eagle feeding and a beach stop, half a day.", summaryMs: "Tasik Dayang Bunting, memberi makan helang dan pantai, separuh hari.", details: { unit: "person", inclusions: ["Boat with life jackets", "Hotel pick-up in Cenang", "Lake entry"], cancellationPolicy: "Free cancellation up to 24 hours before." } },
  { slug: "kl-city-night-tour", type: "activity" as const, price: 12900, featured: false, en: "Kuala Lumpur City Lights Tour", ms: "Lawatan Lampu Bandar Kuala Lumpur", summaryEn: "Petronas Towers, Merdeka Square and a night market dinner.", summaryMs: "Menara Petronas, Dataran Merdeka dan makan malam di pasar malam.", details: { unit: "person", inclusions: ["Guide and air-conditioned van", "Hotel pick-up in KL", "Dinner at a night market"], cancellationPolicy: "Free cancellation up to 24 hours before." } },
  { slug: "bali-rice-terrace-walk", type: "activity" as const, price: 18900, featured: false, en: "Bali Sunrise and Rice Terrace Walk", ms: "Matahari Terbit dan Sawah Padi Bali", summaryEn: "Sunrise at Tegallalang, a village breakfast and a coffee farm.", summaryMs: "Matahari terbit di Tegallalang, sarapan kampung dan ladang kopi.", details: { unit: "person", inclusions: ["Private driver", "Breakfast", "Entry tickets"], cancellationPolicy: "Free cancellation up to 48 hours before." } },
  { slug: "langkawi-sunset-cruise", type: "activity" as const, price: 26900, featured: false, en: "Langkawi Sunset Dinner Cruise", ms: "Pelayaran Makan Malam Matahari Terbenam Langkawi", summaryEn: "A catamaran cruise with swimming, a buffet dinner and the sunset.", summaryMs: "Pelayaran katamaran dengan berenang, makan malam bufet dan matahari terbenam.", details: { unit: "person", inclusions: ["3-hour cruise", "Buffet dinner and drinks", "Hotel transfers"], cancellationPolicy: "Free cancellation up to 48 hours before." } },
  { slug: "klia-private-transfer", type: "transport" as const, price: 9500, featured: false, en: "KLIA Private Airport Transfer", ms: "Pemindahan Lapangan Terbang KLIA Peribadi", summaryEn: "Meet and greet at arrivals and a private car to your KL hotel.", summaryMs: "Disambut di balai ketibaan dan kereta peribadi ke hotel di KL.", details: { unit: "vehicle", inclusions: ["Private car for up to 3 people", "Meet and greet", "60 minutes free waiting"], cancellationPolicy: "Free cancellation up to 24 hours before." } },
  { slug: "kl-genting-day-car", type: "transport" as const, price: 32000, featured: false, en: "KL to Genting Highlands Day Car", ms: "Kereta Sehari KL ke Genting Highlands", summaryEn: "A car and driver for 10 hours, with a stop at Batu Caves.", summaryMs: "Kereta dan pemandu selama 10 jam, singgah di Batu Caves.", details: { unit: "vehicle", inclusions: ["MPV for up to 6 people", "Driver, fuel and tolls", "Batu Caves stop"], cancellationPolicy: "Free cancellation up to 24 hours before." } },
];

const IN_60_DAYS = new Date(Date.now() + 60 * 86_400_000);
const OFFERS = [
  { photo: "maldives", en: "Honeymoon in the Maldives", ms: "Bulan madu di Maldives", summaryEn: "A free sunset cruise and beach dinner on every villa booking.", summaryMs: "Pelayaran matahari terbenam dan makan malam percuma untuk setiap tempahan vila.", link: "/products/maldives-overwater-escape" },
  { photo: "kyoto", en: "Japan early-bird deposit", ms: "Deposit awal Jepun", summaryEn: "Hold your Japan trip with a 25% deposit and pay the rest later.", summaryMs: "Tempah percutian Jepun dengan deposit 25% dan bayar baki kemudian.", link: "/products/tokyo-kyoto-discovery" },
  { photo: "singapore", en: "Singapore weekend for two", ms: "Hujung minggu Singapura untuk dua", summaryEn: "Two nights at Marina Bay with a free Sentosa day pass.", summaryMs: "Dua malam di Marina Bay dengan pas sehari Sentosa percuma.", link: "/products/singapore-city-break" },
  { photo: "phuket", en: "Phuket beach break", ms: "Percutian pantai Phuket", summaryEn: "Save RM300 per couple on Phi Phi island stays this season.", summaryMs: "Jimat RM300 bagi setiap pasangan untuk penginapan pulau Phi Phi musim ini.", link: "/products/phuket-phi-phi-getaway" },
  { photo: "seoul", en: "Korea in autumn", ms: "Korea pada musim luruh", summaryEn: "Autumn colours in Seoul and Nami Island with a Muslim-friendly guide.", summaryMs: "Warna musim luruh di Seoul dan Pulau Nami dengan pemandu mesra Muslim.", link: "/products/seoul-autumn-colours" },
  { photo: "langkawi", en: "School holidays in Langkawi", ms: "Cuti sekolah di Langkawi", summaryEn: "Family rooms, island hopping and a kids' club in one package.", summaryMs: "Bilik keluarga, lawatan pulau dan kelab kanak-kanak dalam satu pakej.", link: "/products/langkawi-family-fun" },
];
// Sample reviews for the demo site only, named as samples so nobody takes them for real customers.
const TESTIMONIALS = [
  { en: "Sample review: Aisyah, Kuala Lumpur", summaryEn: "Our Bali trip was planned to the minute and the villa was even better than the photos. We paid the deposit online and the rest later." },
  { en: "Sample review: Daniel, Penang", summaryEn: "The SOS page in the app gave us the right numbers in Japan when we needed a doctor. Very reassuring to have." },
  { en: "Sample review: Faridah and family, Johor Bahru", summaryEn: "The team arranged our Umrah group of twelve with one contact person for everything. Clear prices and no surprises." },
];
const ARTICLES = [
  { slug: "first-trip-to-japan", photo: "kyoto", en: "Your first trip to Japan: a simple 7-day plan", summaryEn: "Where to stay, how to use the rail pass and what to eat.", bodyEn: "Start in Tokyo for three nights, then take the bullet train to Kyoto.\n\nBuy a prepaid IC card at the airport: it works on trains, buses and in shops.\n\nMany restaurants now show halal or Muslim-friendly signs, and our team can share a list before you fly." },
  { slug: "packing-list-for-umrah", photo: "makkah", en: "Packing list for Umrah", summaryEn: "What to bring, what to leave at home and how to stay comfortable.", bodyEn: "Pack two sets of ihram for men and light, loose clothes for women.\n\nBring comfortable sandals, a small backpack, unscented toiletries and a refillable bottle.\n\nKeep copies of your passport and visa on your phone and in your bag." },
  { slug: "langkawi-with-kids", photo: "langkawi", en: "Langkawi with kids: five easy days out", summaryEn: "Cable car, island hopping, beaches and rainy-day ideas.", bodyEn: "Take the SkyCab early in the morning before the queues.\n\nIsland hopping tours last about four hours: bring hats and sunscreen.\n\nOn a rainy day, the Underwater World aquarium in Cenang keeps everyone happy." },
];

const DESTINATIONS = [
  { photo: "bali", en: "Bali", ms: "Bali", summaryEn: "Rice terraces, temples and beach villas.", summaryMs: "Sawah padi, kuil dan vila pantai.", link: "/products/bali-island-escape" },
  { photo: "kl", en: "Kuala Lumpur", ms: "Kuala Lumpur", summaryEn: "City lights, food and shopping.", summaryMs: "Bandar raya, makanan dan membeli-belah.", link: "/hotels" },
  { photo: "langkawi", en: "Langkawi", ms: "Langkawi", summaryEn: "Island beaches for the whole family.", summaryMs: "Pantai pulau untuk seluruh keluarga.", link: "/products/langkawi-family-fun" },
  { photo: "kyoto", en: "Kyoto", ms: "Kyoto", summaryEn: "Temples, gardens and old streets.", summaryMs: "Kuil, taman dan jalan lama.", link: "/products/tokyo-kyoto-discovery" },
  { photo: "kinabalu", en: "Sabah", ms: "Sabah", summaryEn: "Mount Kinabalu and marine parks.", summaryMs: "Gunung Kinabalu dan taman laut.", link: "/products/kinabalu-adventure" },
  { photo: "singapore", en: "Singapore", ms: "Singapura", summaryEn: "Gardens, Sentosa and hawker food.", summaryMs: "Taman, Sentosa dan makanan penjaja.", link: "/products/singapore-city-break" },
  { photo: "phuket", en: "Phuket", ms: "Phuket", summaryEn: "Turquoise bays and Phi Phi islands.", summaryMs: "Teluk biru dan pulau Phi Phi.", link: "/products/phuket-phi-phi-getaway" },
  { photo: "maldives", en: "Maldives", ms: "Maldives", summaryEn: "Overwater villas and coral reefs.", summaryMs: "Vila atas air dan terumbu karang.", link: "/products/maldives-overwater-escape" },
];

async function storePhoto(name: string, entityId: string): Promise<string> {
  const bytes = readFileSync(path.join(import.meta.dirname, "..", "public", "images", `${name}.jpg`));
  const storageKey = `${randomUUID()}.jpg`;
  if (process.env.FILE_STORAGE === "database") await db.insert(storedFiles).values({ storageKey, bytes });
  else {
    const dir = path.resolve(process.env.UPLOADS_DIR ?? ".data/uploads");
    mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, storageKey), bytes, { flag: "wx" });
  }
  const [row] = await db.insert(files).values({ storageKey, originalName: `${name}.jpg`, mimeType: "image/jpeg", sizeBytes: bytes.length, entityType: "public_image", entityId }).returning({ id: files.id });
  return row!.id;
}

// SOS numbers checked against each official page while building the demo site. Staff check them again before launch.
const CHECKED = new Date().toISOString().slice(0, 10);
const MY_GOV = ["Malaysian Government portal", "https://www.malaysia.gov.my/en/categories/safety-and-community/public-safety/mers-999-emergency-line"] as const;
const SG_GOV = ["Singapore Government", "https://www.gov.sg/contact-us/"] as const;
const SCDF = ["Singapore Civil Defence Force", "https://www.scdf.gov.sg/"] as const;
const TH_GOV = ["Royal Thai Government", "https://www.thailand.go.th/issue-focus-detail/009_152"] as const;
const JNTO = ["Japan National Tourism Organization", "https://www.japan.travel/en/plan/hotline/"] as const;
type Num = readonly [service: "general" | "police" | "ambulance" | "fire" | "tourist_police", label: string, number: string, note: string | null, source: readonly [string, string]];
const SOS: { code: string; safety: string; safetyMs: string; numbers: Num[] }[] = [
  {
    code: "MY",
    safety: "999 connects you to police, ambulance, fire and civil defence.\nKeep a copy of your passport and booking details on your phone.",
    safetyMs: "999 menghubungkan anda dengan polis, ambulans, bomba dan pertahanan awam.\nSimpan salinan pasport dan butiran tempahan dalam telefon anda.",
    numbers: [["general", "MERS 999", "999", "Police, ambulance, fire and rescue, and civil defence.", MY_GOV]],
  },
  {
    code: "SG",
    safety: "Police is 999. Ambulance and fire are 995.\nCarry your passport or a copy: police may ask for identification.",
    safetyMs: "Polis 999. Ambulans dan bomba 995.\nBawa pasport atau salinannya: polis mungkin meminta pengenalan diri.",
    numbers: [["police", "Police", "999", null, SG_GOV], ["ambulance", "Emergency ambulance", "995", null, SCDF], ["fire", "Fire and rescue", "995", null, SCDF]],
  },
  {
    code: "TH",
    safety: "Tourist police on 1155 speak English and answer 24 hours a day.\nThe 191 operator may not speak English: try 1155 if you need help in English.",
    safetyMs: "Polis pelancong di 1155 bercakap bahasa Inggeris dan dibuka 24 jam.\nOperator 191 mungkin tidak bercakap bahasa Inggeris: cuba 1155 jika perlukan bantuan dalam bahasa Inggeris.",
    numbers: [
      ["tourist_police", "Tourist police", "1155", "English spoken, 24 hours.", TH_GOV], ["police", "Police", "191", null, TH_GOV],
      ["ambulance", "Medical emergency", "1669", null, TH_GOV], ["fire", "Fire", "199", null, TH_GOV],
    ],
  },
  {
    code: "JP",
    safety: "Police is 110. Fire and ambulance are 119.\nAmbulance transport by the fire service is free of charge.",
    safetyMs: "Polis 110. Bomba dan ambulans 119.\nPengangkutan ambulans oleh perkhidmatan bomba adalah percuma.",
    numbers: [["police", "Police", "110", null, JNTO], ["ambulance", "Ambulance", "119", null, JNTO], ["fire", "Fire", "119", null, JNTO]],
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
      .values({ slug: d.slug, type: d.type, status: "published", supplierId: supplier!.id, priceFrom: d.price, details: d.details, isFeatured: false })
      .onConflictDoNothing().returning({ id: products.id });
    if (product) {
      await db.insert(productTranslations).values([{ productId: product.id, locale: "en", title: d.en }, { productId: product.id, locale: "ms", title: d.ms }]);
    }
    // Keeps demo settings (such as the deposit) up to date in a database made by an earlier version.
    else await db.update(products).set({ details: d.details }).where(eq(products.slug, d.slug));
    console.log(`${product ? "Added" : "Updated"}: ${d.slug}`);
  }
  for (const c of SOS) {
    const [added] = await db.insert(sosCountries).values({ code: c.code, safetyInfo: c.safety, safetyInfoMs: c.safetyMs, isPublished: true }).onConflictDoNothing().returning();
    if (!added) continue; // Staff may have changed it: leave it alone.
    await db.insert(emergencyContacts).values(c.numbers.map(([service, label, number, note, [sourceName, sourceUrl]], i) => ({
      countryCode: c.code, service, label, number, note, sourceName, sourceUrl, verifiedOn: CHECKED, isPublished: true, sortOrder: i,
    })));
    console.log(`Added SOS numbers: ${c.code}`);
  }
  for (const x of EXTRAS) {
    const [product] = await db.insert(products)
      .values({ slug: x.slug, type: x.type, status: "published", bookingMode: "book_now", priceFrom: x.price, details: x.details, isFeatured: x.featured })
      .onConflictDoNothing().returning({ id: products.id });
    if (!product) continue;
    await db.insert(productTranslations).values([
      { productId: product.id, locale: "en", title: x.en, summary: x.summaryEn, description: `${x.summaryEn}\n\n${SAMPLE}` },
      { productId: product.id, locale: "ms", title: x.ms, summary: x.summaryMs },
    ]);
    console.log(`Added: ${x.slug}`);
  }
  // Photos only for demo products that have none, so a photo chosen by staff is kept.
  for (const [slug, photo] of Object.entries(PHOTOS)) {
    const [product] = await db.select({ id: products.id }).from(products).where(and(eq(products.slug, slug), isNull(products.imageFileId)));
    if (!product) continue;
    await db.update(products).set({ imageFileId: await storePhoto(photo, product.id) }).where(eq(products.id, product.id));
    console.log(`Added photo: ${slug}`);
  }
  // Homepage destinations: each demo place is added once, so places added by staff stay and are not repeated.
  {
    for (const [position, d] of DESTINATIONS.entries()) {
      const [had] = await db.select({ id: contentItems.id }).from(contentItems).where(and(eq(contentItems.kind, "destination"), eq(contentItems.titleEn, d.en))).limit(1);
      if (had) continue;
      const id = randomUUID();
      await db.insert(contentItems).values({
        id, kind: "destination", status: "published", titleEn: d.en, titleMs: d.ms, summaryEn: d.summaryEn, summaryMs: d.summaryMs,
        linkUrl: d.link, position, imageFileId: await storePhoto(d.photo, id),
      });
      console.log(`Added destination: ${d.en}`);
    }
  }
  // Sample reviews and articles, each only when there are none of that kind yet. The homepage does not show them.
  const none = async (kind: "testimonial" | "article") =>
    !(await db.select({ id: contentItems.id }).from(contentItems).where(eq(contentItems.kind, kind)).limit(1)).length;
  // Each demo offer is added once, so offers added by staff stay and are not repeated.
  {
    for (const [position, o] of OFFERS.entries()) {
      const [had] = await db.select({ id: contentItems.id }).from(contentItems).where(and(eq(contentItems.kind, "offer"), eq(contentItems.titleEn, o.en))).limit(1);
      if (had) continue;
      const id = randomUUID();
      await db.insert(contentItems).values({ id, kind: "offer", status: "published", titleEn: o.en, titleMs: o.ms, summaryEn: o.summaryEn, summaryMs: o.summaryMs, linkUrl: o.link, position, expiresAt: IN_60_DAYS, imageFileId: await storePhoto(o.photo, id) });
      console.log(`Added offer: ${o.en}`);
    }
  }
  if (await none("testimonial")) {
    await db.insert(contentItems).values(TESTIMONIALS.map((t, position) => ({ kind: "testimonial" as const, status: "published" as const, titleEn: t.en, summaryEn: t.summaryEn, position })));
    console.log("Added sample reviews");
  }
  if (await none("article")) {
    for (const [position, a] of ARTICLES.entries()) {
      const id = randomUUID();
      await db.insert(contentItems).values({ id, kind: "article", status: "published", slug: a.slug, titleEn: a.en, summaryEn: a.summaryEn, bodyEn: a.bodyEn, position, publishAt: new Date(Date.now() - 86_400_000), imageFileId: await storePhoto(a.photo, id) });
    }
    console.log("Added articles");
  }
  // Corporate demo: two suppliers handled by hand, an organisation with a two-step approval, requests at each stage,
  // a quotation with two versions turned into a booking, tenders and a delegation. Added once, by organisation name.
  for (const s of [
    { name: "Seri Coach Charter (demo)", connection: "manual" as const, productTypes: ["transport" as const], contactName: "Operations desk", contactEmail: "ops@coach.example", contactPhone: "+60 3-1111 2222", settings: { notes: "Sample supplier. Book coaches at least 7 days ahead." } },
    { name: "Harbour View Hotels (demo)", connection: "manual" as const, productTypes: ["hotel" as const], contactName: "Group sales", contactEmail: "groups@hotels.example", contactPhone: "+60 3-3333 4444", settings: { notes: "Sample supplier. Group rates from 10 rooms." } },
  ]) {
    const [had] = await db.select({ id: suppliers.id }).from(suppliers).where(eq(suppliers.name, s.name));
    if (!had) { await db.insert(suppliers).values(s); console.log(`Added supplier: ${s.name}`); }
  }
  const ORG = "Harmoni Energy Sdn. Bhd. (demo)";
  const [hadOrg] = await db.select({ id: organisations.id }).from(organisations).where(eq(organisations.name, ORG));
  if (!hadOrg) {
    const ago = (days: number, hours = 0) => new Date(Date.now() - days * 86_400_000 - hours * 3_600_000);
    const [org] = await db.insert(organisations).values({ name: ORG, type: "company", registrationNumber: "201901000001 (demo)", address: "Level 12, Menara Contoh, Kuala Lumpur", billingEmail: "accounts@harmoni.example", phone: "+60 3-5555 6666" }).returning({ id: organisations.id });
    const [org2] = await db.insert(organisations).values({ name: "Institut Latihan Pelangi (demo)", type: "education", billingEmail: "bendahari@pelangi.example" }).returning({ id: organisations.id });
    await db.insert(approvalSteps).values([
      { organisationId: org!.id, position: 1, name: "Head of department", role: "approver" },
      { organisationId: org!.id, position: 2, name: "Finance check", role: "finance" },
    ]);
    const password = newPassword();
    const passwordHash = await hashPassword(password);
    const person = async (email: string, fullName: string, roles: ("requester" | "approver" | "finance" | "org_admin")[], jobTitle: string, organisationId = org!.id) => {
      let [u] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
      u ??= (await db.insert(users).values({ email, fullName, passwordHash, emailVerifiedAt: new Date() }).returning({ id: users.id }))[0];
      await db.insert(organisationMembers).values({ organisationId, userId: u!.id, roles, jobTitle }).onConflictDoNothing();
      return u!.id;
    };
    const officer = await person("officer@harmoni.example", "Aisyah Rahman", ["requester"], "Travel coordinator");
    const head = await person("head@harmoni.example", "Daniel Wong", ["approver"], "Head of Engineering");
    const finance = await person("finance@harmoni.example", "Priya Nair", ["finance"], "Finance manager");
    await person("admin@pelangi.example", "Hafiz Osman", ["org_admin", "requester"], "Pegawai Tadbir", org2!.id);
    const steps = [{ position: 1, name: "Head of department", role: "approver" }, { position: 2, name: "Finance check", role: "finance" }];

    // 1. The whole way: sent, approved twice, quoted twice, accepted and booked.
    const [r1] = await db.insert(travelRequests).values({
      reference: newTravelRequestReference(), organisationId: org!.id, requestedById: officer, status: "booked", travelType: "group",
      purpose: "Engineering delegation to the Tokyo energy expo", destination: "Tokyo, Japan", departOn: day(45), returnOn: day(50), travellers: 12,
      projectReference: "HE-2027-EXPO", budget: 9000000, details: "12 engineers. Return flights from KLIA, 5 nights near the expo, expo passes, airport coach both ways.",
      steps, currentStep: 3, submittedAt: ago(12), approvedAt: ago(10, 20), quotedAt: ago(9), bookedAt: ago(6), submissionKey: randomUUID(),
    }).returning();
    await db.insert(approvals).values([
      { travelRequestId: r1!.id, position: 1, stepName: "Head of department", decision: "approved", decidedById: head, comment: "Approved for the full team.", decidedAt: ago(11, 22) },
      { travelRequestId: r1!.id, position: 2, stepName: "Finance check", decision: "approved", decidedById: finance, comment: "Within the expo budget.", decidedAt: ago(10, 20) },
    ]);
    const v1 = [
      { description: "Return flights KUL-HND, economy", quantity: 12, unitAmount: 285000 },
      { description: "Hotel, 5 nights, twin sharing (6 rooms)", quantity: 6, unitAmount: 420000 },
      { description: "Expo passes", quantity: 12, unitAmount: 45000 },
      { description: "Airport coach, both ways", quantity: 1, unitAmount: 380000 },
    ];
    const v2 = [{ ...v1[0]!, unitAmount: 268000 }, v1[1]!, v1[2]!, v1[3]!, { description: "Group dinner on arrival", quantity: 12, unitAmount: 15000 }];
    const sum = (l: typeof v1) => l.reduce((s, x) => s + x.quantity * x.unitAmount, 0);
    const [q1] = await db.insert(quotations).values({
      number: newQuotationNumber(), status: "accepted", organisationId: org!.id, travelRequestId: r1!.id, contactName: "Aisyah Rahman", contactEmail: "officer@harmoni.example",
      latestVersion: 2, acceptedVersion: 2, acceptedAt: ago(6), acceptedById: officer, createdAt: ago(9, 2),
    }).returning();
    await db.insert(quotationVersions).values([
      { quotationId: q1!.id, version: 1, title: "Tokyo energy expo delegation, 12 travellers", lines: v1, totalAmount: sum(v1), validUntil: day(20), notes: "Sample quotation. Flights held until the valid date.", sentAt: ago(9), createdAt: ago(9, 2) },
      { quotationId: q1!.id, version: 2, title: "Tokyo energy expo delegation, 12 travellers", lines: v2, totalAmount: sum(v2), validUntil: day(20), notes: "Sample quotation. Lower group fare, and a welcome dinner added as asked.", sentAt: ago(7), createdAt: ago(7, 3) },
    ]);
    const [b1] = await db.insert(bookings).values({
      reference: newBookingReference(), customerId: officer, source: "web", contactName: "Aisyah Rahman", contactEmail: "officer@harmoni.example",
      customerNote: `From quotation ${q1!.number} version 2`, status: "confirmed", currency: "MYR", totalAmount: sum(v2), organisationId: org!.id, quotationId: q1!.id,
      projectReference: "HE-2027-EXPO", createdAt: ago(6),
    }).returning();
    await db.insert(bookingItems).values({
      bookingId: b1!.id, type: "package", title: "Tokyo energy expo delegation, 12 travellers", startsAt: new Date(`${day(45)}T00:00:00+08:00`), endsAt: new Date(`${day(50)}T00:00:00+08:00`),
      quantity: 12, amount: sum(v2), fulfilmentStatus: "confirmed",
      snapshot: { title: "Tokyo energy expo delegation", unitAmount: sum(v2), startsOn: day(45), inclusions: v2.map((l) => `${l.quantity} × ${l.description}`), cancellationPolicy: "As in the quotation.", lines: v2.map((l, i) => ({ key: `line${i + 1}`, label: l.description, amount: l.unitAmount, quantity: l.quantity })) },
    });
    await db.update(quotations).set({ bookingId: b1!.id }).where(eq(quotations.id, q1!.id));

    // 2. Waiting for the finance step. 3. Approved and waiting for EW Travel's quotation.
    const [r2] = await db.insert(travelRequests).values({
      reference: newTravelRequestReference(), organisationId: org!.id, requestedById: officer, travelType: "domestic", purpose: "Site visit, Bintulu plant",
      destination: "Bintulu, Sarawak", departOn: day(20), returnOn: day(22), travellers: 3, projectReference: "HE-OPS-114", budget: 900000,
      details: "3 engineers, return flights from KUL and 2 nights near the plant. Car hire for 3 days.", steps, currentStep: 2, submittedAt: ago(2), submissionKey: randomUUID(),
    }).returning();
    await db.insert(approvals).values({ travelRequestId: r2!.id, position: 1, stepName: "Head of department", decision: "approved", decidedById: head, decidedAt: ago(1, 5) });
    const [r3] = await db.insert(travelRequests).values({
      reference: newTravelRequestReference(), organisationId: org!.id, requestedById: officer, status: "approved", travelType: "international", purpose: "Supplier meeting in Singapore",
      destination: "Singapore", departOn: day(30), returnOn: day(31), travellers: 2, details: "2 managers, 1 night near Marina Bay, morning flight out and evening back.",
      steps, currentStep: 3, submittedAt: ago(4), approvedAt: ago(3), submissionKey: randomUUID(),
    }).returning();
    await db.insert(approvals).values([
      { travelRequestId: r3!.id, position: 1, stepName: "Head of department", decision: "approved", decidedById: head, decidedAt: ago(3, 8) },
      { travelRequestId: r3!.id, position: 2, stepName: "Finance check", decision: "approved", decidedById: finance, comment: "OK.", decidedAt: ago(3) },
    ]);

    // RFQ and tenders.
    const [staff] = await db.select({ id: users.id }).from(users).where(eq(users.kind, "staff")).limit(1);
    await db.insert(tenders).values([
      { reference: newTenderReference(), kind: "tender", title: "Official travel management services, 2027 to 2029 (sample)", issuer: "State agency (demo)", issuerReference: "SAMPLE/T/2027/08", closesAt: new Date(`${day(5)}T12:00:00+08:00`), estimatedValue: 250000000, assignedToId: staff?.id ?? null, notes: "Sample record. Need audited accounts and 3 references." },
      { reference: newTenderReference(), kind: "rfq", title: "Year-end staff retreat, 80 people (sample)", issuer: ORG, organisationId: org!.id, status: "won", closesAt: ago(20), submittedAt: ago(22), decidedAt: ago(15), estimatedValue: 18000000, assignedToId: staff?.id ?? null, result: "Won at RM 172,400. Contract signed." },
    ]);

    // A delegation with rooms, transfers and the plan, linked to the booking above.
    const names = ["Aisyah Rahman", "Daniel Wong", "Lim Wei Jie", "Nurul Huda", "Arjun Pillai", "Tan Mei Ling", "Faizal Hassan", "Siti Aminah", "Kevin Lau", "Rajesh Kumar", "Chong Li Na", "Amir Firdaus"];
    const [g] = await db.insert(travelGroups).values({
      reference: newGroupReference(), name: "Harmoni Energy delegation to Tokyo (demo)", organisationId: org!.id, bookingId: b1!.id, destination: "Tokyo, Japan",
      startsOn: day(45), endsOn: day(50), leaderName: "Daniel Wong", leaderPhone: "+60 12-000 0002",
      transfers: [
        { date: day(45), time: "07:00", from: "KLIA Terminal 1", to: "Flight to HND", vehicle: "", note: "Meet at row H, 3 hours before." },
        { date: day(45), time: "16:30", from: "Haneda airport", to: "Hotel", vehicle: "45-seat coach", note: "Driver holds an EW Travel sign." },
        { date: day(50), time: "09:00", from: "Hotel", to: "Haneda airport", vehicle: "45-seat coach", note: "" },
      ],
      itinerary: [
        { date: day(45), title: "Fly to Tokyo", details: "Arrive in the afternoon, check in, welcome dinner." },
        { date: day(46), title: "Expo day 1", details: "Opening keynote and exhibition halls." },
        { date: day(47), title: "Expo day 2", details: "Partner meetings." },
        { date: day(48), title: "Plant visit", details: "Coach to the partner's plant, lunch included." },
        { date: day(49), title: "Free day", details: "" },
        { date: day(50), title: "Fly home", details: "Check out by 08:30." },
      ],
      notes: "Sample group. One vegetarian, one halal meal request.",
    }).returning();
    await db.insert(groupMembers).values(names.map((fullName, i) => ({
      groupId: g!.id, fullName, role: i === 1 ? "Leader" : "Delegate", room: String(101 + Math.floor(i / 2)), roomType: "Twin", position: i,
      phone: `+60 12-000 00${String(i + 1).padStart(2, "0")}`, notes: i === 3 ? "Vegetarian" : i === 6 ? "Halal meals" : null,
    })));
    console.log(`Added corporate demo: ${ORG} with 3 requests, a quotation, a booking, 2 tenders and a group`);
    console.log(`Demo organisation logins (password for all: ${password}): officer@harmoni.example, head@harmoni.example, finance@harmoni.example, admin@pelangi.example`);
  }
} finally {
  await close();
}
