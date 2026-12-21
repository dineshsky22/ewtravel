// The homepage. Everything on it comes from /admin/content, /admin/content/settings and featured products.
import Link from "next/link";
import { ProductCard, PhotoCard, imageUrl } from "@/components/product-card";
import { SearchPanel } from "@/components/search/search-panel";
import type { SectionKey, TextKey } from "@/lib/content/definitions";
import { homepageItems, listProducts, type ContentItem } from "@/lib/content/items";
import { getSettings, textReader } from "@/lib/content/settings";
import { makeT, pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { SEARCH_TABS, todayMY } from "@/lib/search";
import { BannerCarousel } from "./banner-carousel";

const ICONS: Record<string, string> = {
  flights: "M2 16l20-6-20-6 3 6-3 6zm3-6h9",
  hotels: "M3 20V6h11v14M14 10h7v10M6 9h2M6 13h2M10 9h1M10 13h1M17 13h1M17 16h1M2 20h20",
  packages: "M4 8h16v12H4zM9 8V5h6v3M4 13h16",
  activities: "M12 3l2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.6 6.7 19.4l1.1-6L3.4 9.3l6-.8z",
  transport: "M4 16V8a3 3 0 013-3h10a3 3 0 013 3v8M4 16h16v3H4zM7 19v2M17 19v2M4 11h16",
};

export async function Homepage({ preview = false, at }: { preview?: boolean; at?: Date }) {
  const [locale, settings, items, featured] = await Promise.all([
    getLocale(), getSettings(), homepageItems(preview, at), listProducts({ featured: true, limit: 8 }),
  ]);
  const t = makeT(locale);
  const text = textReader(settings, locale);
  const title = (i: ContentItem) => pick(locale, i.titleEn, i.titleMs);
  const summary = (i: ContentItem) => pick(locale, i.summaryEn, i.summaryMs);

  const sections: Record<SectionKey, React.ReactNode> = {
    modules: (
      <Grid cols="lg:grid-cols-5">
        {SEARCH_TABS.map((tab) => (
          <li key={tab.key}>
            <Link href={`/${tab.key}`} className="group flex h-full flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 hover:border-sky-700 hover:shadow-md">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-8 w-8 text-sky-800" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
                <path d={ICONS[tab.key]} />
              </svg>
              <span className="font-semibold group-hover:text-sky-800">{t(tab.label)}</span>
              <span className="text-sm text-slate-600">{text(tab.key)}</span>
            </Link>
          </li>
        ))}
      </Grid>
    ),
    offers: items.offer.length ? (
      <Grid cols="lg:grid-cols-3">
        {items.offer.map((i) => (
          <li key={i.id}>
            <PhotoCard
              href={i.linkUrl} image={imageUrl(i.imageFileId)} title={title(i)} text={summary(i)}
              note={i.expiresAt ? t("Until {date}", { date: i.expiresAt.toLocaleDateString(locale === "ms" ? "ms-MY" : "en-MY", { dateStyle: "medium", timeZone: "Asia/Kuala_Lumpur" }) }) : undefined}
            />
          </li>
        ))}
      </Grid>
    ) : null,
    featured: featured.length ? <Grid cols="lg:grid-cols-4">{featured.map((p) => <li key={p.id}><ProductCard product={p} locale={locale} /></li>)}</Grid> : null,
    destinations: items.destination.length ? (
      <Grid cols="lg:grid-cols-4">
        {items.destination.map((i) => <li key={i.id}><PhotoCard href={i.linkUrl} image={imageUrl(i.imageFileId)} title={title(i)} text={summary(i)} /></li>)}
      </Grid>
    ) : null,
    reasons: items.reason.length ? (
      <Grid cols="lg:grid-cols-3">
        {items.reason.map((i) => (
          <li key={i.id} className="rounded-xl bg-white p-6 ring-1 ring-slate-200">
            <h3 className="font-semibold">{title(i)}</h3>
            <p className="mt-2 text-slate-600">{summary(i)}</p>
          </li>
        ))}
      </Grid>
    ) : null,
    testimonials: items.testimonial.length ? (
      <Grid cols="lg:grid-cols-3">
        {items.testimonial.map((i) => (
          <li key={i.id} className="rounded-xl bg-white p-6 ring-1 ring-slate-200">
            <figure>
              <blockquote className="text-slate-700">“{summary(i)}”</blockquote>
              <figcaption className="mt-3 font-semibold">{title(i)}</figcaption>
            </figure>
          </li>
        ))}
      </Grid>
    ) : null,
    articles: items.article.length ? (
      <Grid cols="lg:grid-cols-3">
        {items.article.map((i) => (
          <li key={i.id}><PhotoCard href={`/articles/${i.slug}`} image={imageUrl(i.imageFileId)} title={title(i)} text={summary(i)} note={t("Read more")} /></li>
        ))}
      </Grid>
    ) : null,
    signup: (
      <div className="mt-2 flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between">
        <p className="text-slate-600">{text("signupText")}</p>
        <Link href="/signup" className="rounded-md bg-sky-800 px-5 py-3 font-semibold text-white hover:bg-sky-900">{t("Sign up")}</Link>
      </div>
    ),
  };
  const shown = settings.sections.order.filter((key) => !settings.sections.hidden.includes(key) && sections[key]);

  return (
    <main id="main">
      {items.banner.length ? (
        <>
          <h1 className="sr-only">{text("heroTitle")}</h1>
          <BannerCarousel locale={locale} banners={items.banner.map((b) => ({ id: b.id, title: title(b), text: summary(b), image: imageUrl(b.imageFileId), href: b.linkUrl }))} />
        </>
      ) : (
        <section className="bg-gradient-to-br from-sky-900 via-sky-800 to-sky-700 text-white">
          <div className="mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
            <h1 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">{text("heroTitle")}</h1>
            <p className="mt-4 max-w-2xl text-lg text-sky-100">{text("heroText")}</p>
          </div>
        </section>
      )}
      <div className="relative z-10 mx-auto -mt-16 max-w-6xl px-4 pb-4 sm:px-6">
        <SearchPanel today={todayMY()} locale={locale} />
      </div>
      {shown.map((key, i) => (
        <section key={key} aria-labelledby={`section-${key}`} className={i % 2 ? "bg-slate-50" : ""}>
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 id={`section-${key}`} className="text-2xl font-semibold">{text(`${key}Title` as TextKey)}</h2>
            {sections[key]}
          </div>
        </section>
      ))}
    </main>
  );
}

function Grid({ cols, children }: { cols: string; children: React.ReactNode }) {
  return <ul className={`mt-6 grid gap-4 sm:grid-cols-2 ${cols}`}>{children}</ul>;
}
