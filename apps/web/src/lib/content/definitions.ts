// What staff can edit on the homepage. Safe to use in the browser.

export const TEXTS = {
  heroTitle: { label: "Main heading (when there is no banner)", en: "Where do you want to go next?", ms: "Ke mana anda mahu pergi seterusnya?" },
  heroText: {
    label: "Text under the main heading",
    en: "Search flights, hotels, holiday packages, activities and transport, and book them all with EW Travel.",
    ms: "Cari penerbangan, hotel, pakej percutian, aktiviti dan pengangkutan, dan tempah semuanya dengan EW Travel.",
  },
  modulesTitle: { label: "What you can book: heading", en: "What you can book", ms: "Apa yang boleh ditempah" },
  flights: { label: "Flights: short text", en: "Return and one-way fares.", ms: "Tambang pergi balik dan sehala." },
  hotels: { label: "Hotels: short text", en: "Stays in Malaysia and around the world.", ms: "Penginapan di Malaysia dan seluruh dunia." },
  packages: { label: "Packages: short text", en: "Holidays with stays and tours together.", ms: "Percutian dengan penginapan dan lawatan sekali." },
  activities: { label: "Activities: short text", en: "Tours, attractions and day trips.", ms: "Lawatan, tarikan dan perjalanan sehari." },
  transport: { label: "Transport: short text", en: "Airport transfers and private transport.", ms: "Pemindahan lapangan terbang dan pengangkutan persendirian." },
  featuredTitle: { label: "Featured products: heading", en: "Featured", ms: "Pilihan" },
  destinationsTitle: { label: "Destinations: heading", en: "Popular destinations", ms: "Destinasi popular" },
  offersTitle: { label: "Offers: heading", en: "Offers", ms: "Tawaran" },
  reasonsTitle: { label: "Why book with us: heading", en: "Why book with EW Travel", ms: "Mengapa menempah dengan EW Travel" },
  testimonialsTitle: { label: "Testimonials: heading", en: "What our travellers say", ms: "Kata pelancong kami" },
  articlesTitle: { label: "Travel articles: heading", en: "Travel articles", ms: "Artikel pelancongan" },
  signupTitle: { label: "Sign up: heading", en: "Create a free account", ms: "Buka akaun percuma" },
  signupText: { label: "Sign up: text", en: "Save time at checkout and keep all your trips together.", ms: "Jimat masa semasa membayar dan simpan semua perjalanan anda di satu tempat." },
  footerText: { label: "Footer: about text", en: "Flights, hotels, holiday packages, activities and transport, booked in one place.", ms: "Penerbangan, hotel, pakej percutian, aktiviti dan pengangkutan, ditempah di satu tempat." },
  footerPayments: { label: "Footer: payments text", en: "Secure payments by card, FPX and GrabPay, processed by Stripe.", ms: "Pembayaran selamat dengan kad, FPX dan GrabPay, diproses oleh Stripe." },
} as const;
export type TextKey = keyof typeof TEXTS;

/** The homepage sections under the search panel. Sections without published items hide themselves. */
export const SECTIONS = [
  { key: "modules", label: "What you can book" },
  { key: "offers", label: "Offers" },
  { key: "featured", label: "Featured products" },
  { key: "destinations", label: "Destinations" },
  { key: "reasons", label: "Why book with us" },
  { key: "testimonials", label: "Testimonials" },
  { key: "articles", label: "Travel articles" },
  { key: "signup", label: "Sign up" },
] as const;
export type SectionKey = (typeof SECTIONS)[number]["key"];

export const SOCIAL = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", whatsapp: "WhatsApp" } as const;

export type ContentKind = "banner" | "destination" | "offer" | "reason" | "testimonial" | "article";
export const CONTENT_KINDS: Record<ContentKind, { label: string; one: string; title: string; summary: string; link: boolean; image: boolean }> = {
  banner: { label: "Banners", one: "banner", title: "Heading", summary: "Text", link: true, image: true },
  offer: { label: "Offers", one: "offer", title: "Offer", summary: "Details", link: true, image: true },
  destination: { label: "Destinations", one: "destination", title: "Place", summary: "Short text", link: true, image: true },
  reason: { label: "Why book with us", one: "reason", title: "Heading", summary: "Text", link: false, image: false },
  testimonial: { label: "Testimonials", one: "testimonial", title: "Customer's name", summary: "What they said", link: false, image: false },
  article: { label: "Travel articles", one: "article", title: "Title", summary: "Short summary", link: false, image: true },
};
export const isContentKind = (value: string): value is ContentKind => Object.hasOwn(CONTENT_KINDS, value);
