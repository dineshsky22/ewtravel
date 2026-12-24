import { ProductCard } from "@/components/product-card";
import { SearchPanel } from "@/components/search/search-panel";
import { listProducts } from "@/lib/content/items";
import { getSettings, textReader } from "@/lib/content/settings";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { todayMY, type SearchTab } from "@/lib/search";
import Image from "next/image";
import Link from "next/link";
import { PACKAGE_CATEGORIES } from "@/lib/packages";
import type { ProductDetails } from "@/lib/bookings/service";

/** Demo photos behind each page's search form. Replace them in public/images before launch. */
const PHOTOS: Record<SearchTab, string> = {
  flights: "/images/flight.jpg", hotels: "/images/pool.jpg", packages: "/images/islands.jpg", activities: "/images/beach.jpg", transport: "/images/kl.jpg",
};

const HEADINGS: Record<SearchTab, string> = {
  flights: "Search flights",
  hotels: "Find a hotel",
  packages: "Holiday packages",
  activities: "Things to do",
  transport: "Airport transfers and transport",
};

/** The page behind each main menu link: its own search form, then the products staff have published. */
export async function ProductLanding({ tab, category }: { tab: SearchTab; category?: string }) {
  const [locale, settings, all] = await Promise.all([getLocale(), getSettings(), listProducts({ type: tab })]);
  const used = tab === "packages" ? PACKAGE_CATEGORIES.filter(([k]) => all.some((p) => (p.details as ProductDetails).category === k)) : [];
  const products = category ? all.filter((p) => (p.details as ProductDetails).category === category) : all;
  const t = makeT(locale);
  return (
    <main id="main">
      <section className="relative isolate overflow-hidden bg-sky-950">
        <Image src={PHOTOS[tab]} alt="" fill preload sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-sky-950/90 via-sky-950/65 to-sky-950/30" />
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 pb-14 pt-16 sm:px-6 sm:pt-24">
          <div className="text-white">
            <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.3em] text-orange-300"><span aria-hidden="true" className="h-px w-10 bg-orange-300" />EW Travel</p>
            <h1 className="mt-4 text-4xl font-semibold sm:text-5xl">{t(HEADINGS[tab])}</h1>
            <p className="mt-3 max-w-xl text-lg text-white/80">{textReader(settings, locale)(tab)}</p>
          </div>
          <SearchPanel today={todayMY()} locale={locale} initialTab={tab} single />
        </div>
      </section>
      {used.length ? (
        <nav aria-label={t("Categories")} className="mx-auto flex max-w-7xl flex-wrap gap-2 px-4 pt-10 sm:px-6">
          {[["", "All packages"] as const, ...used].map(([k, label]) => (
            <Link key={k} href={k ? `/packages?category=${k}` : "/packages"} aria-current={(category ?? "") === k ? "page" : undefined}
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium shadow-sm transition hover:border-orange-300 aria-[current]:border-sky-900 aria-[current]:bg-sky-900 aria-[current]:text-white">{t(label)}</Link>
          ))}
        </nav>
      ) : null}
      {products.length ? (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6" aria-labelledby="available">
          <h2 id="available" className="text-2xl font-semibold">{t("Available now")}</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((p) => <li key={p.id}><ProductCard product={p} locale={locale} /></li>)}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
