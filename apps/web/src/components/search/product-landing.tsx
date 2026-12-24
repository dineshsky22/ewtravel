import { ProductCard } from "@/components/product-card";
import { SearchPanel } from "@/components/search/search-panel";
import { listProducts } from "@/lib/content/items";
import { getSettings, textReader } from "@/lib/content/settings";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { todayMY, type SearchTab } from "@/lib/search";
import Link from "next/link";
import { PACKAGE_CATEGORIES } from "@/lib/packages";
import type { ProductDetails } from "@/lib/bookings/service";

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
      <section className="bg-gradient-to-br from-sky-900 to-sky-700">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 sm:px-6">
          <div className="text-white">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t(HEADINGS[tab])}</h1>
            <p className="mt-2 text-sky-100">{textReader(settings, locale)(tab)}</p>
          </div>
          <SearchPanel today={todayMY()} locale={locale} initialTab={tab} single />
        </div>
      </section>
      {used.length ? (
        <nav aria-label={t("Categories")} className="mx-auto flex max-w-6xl flex-wrap gap-2 px-4 pt-10 sm:px-6">
          {[["", "All packages"] as const, ...used].map(([k, label]) => (
            <Link key={k} href={k ? `/packages?category=${k}` : "/packages"} aria-current={(category ?? "") === k ? "page" : undefined}
              className="rounded-full border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 aria-[current]:border-sky-800 aria-[current]:bg-sky-800 aria-[current]:text-white">{t(label)}</Link>
          ))}
        </nav>
      ) : null}
      {products.length ? (
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6" aria-labelledby="available">
          <h2 id="available" className="text-2xl font-semibold">{t("Available now")}</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((p) => <li key={p.id}><ProductCard product={p} locale={locale} /></li>)}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
