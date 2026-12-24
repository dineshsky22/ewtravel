// The homepage. Everything on it comes from /admin/content, /admin/content/settings and featured products.
import Image from "next/image";
import Link from "next/link";
import { ProductCard, PhotoCard, imageUrl } from "@/components/product-card";
import { SearchPanel } from "@/components/search/search-panel";
import type { SectionKey, TextKey } from "@/lib/content/definitions";
import { homepageItems, listProducts, type ContentItem } from "@/lib/content/items";
import { getSettings, textReader } from "@/lib/content/settings";
import { makeT, pick } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { getLocale } from "@/lib/locale";
import { SEARCH_TABS, todayMY } from "@/lib/search";
import { BannerCarousel } from "./banner-carousel";
import { HeroArt } from "./hero-art";

const ICONS: Record<string, string> = {
  flights: "M2 16l20-6-20-6 3 6-3 6zm3-6h9",
  hotels: "M3 20V6h11v14M14 10h7v10M6 9h2M6 13h2M10 9h1M10 13h1M17 13h1M17 16h1M2 20h20",
  packages: "M4 8h16v12H4zM9 8V5h6v3M4 13h16",
  activities: "M12 3l2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.6 6.7 19.4l1.1-6L3.4 9.3l6-.8z",
  transport: "M4 16V8a3 3 0 013-3h10a3 3 0 013 3v8M4 16h16v3H4zM7 19v2M17 19v2M4 11h16",
};
/** Photos for the "What you can book" tiles. Demo photos: replace them in public/images before launch. */
const TILE_PHOTOS: Record<string, string> = {
  flights: "/images/flight.jpg", hotels: "/images/resort.jpg", packages: "/images/bali.jpg", activities: "/images/beach.jpg", transport: "/images/city.jpg",
};

export async function Homepage({ preview = false, at }: { preview?: boolean; at?: Date }) {
  const [locale, settings, items, featured] = await Promise.all([
    getLocale(), getSettings(), homepageItems(preview, at), listProducts({ featured: true, limit: 6 }),
  ]);
  const t = makeT(locale);
  const spotlight = featured.find((p) => p.type === "package" && p.imageFileId) ?? featured.find((p) => p.imageFileId) ?? featured[0];
  const text = textReader(settings, locale);
  const title = (i: ContentItem) => pick(locale, i.titleEn, i.titleMs);
  const summary = (i: ContentItem) => pick(locale, i.summaryEn, i.summaryMs);

  const sections: Record<SectionKey, React.ReactNode> = {
    modules: (
      <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {SEARCH_TABS.map((tab, i) => (
          <li key={tab.key} className={i === 0 ? "col-span-2 lg:col-span-1" : ""}>
            <Link href={`/${tab.key}`} className="group relative flex h-52 flex-col justify-end overflow-hidden rounded-3xl p-5 sm:h-64 text-white shadow-lg shadow-slate-900/10 lg:h-80">
              <Image src={TILE_PHOTOS[tab.key]!} alt="" fill sizes="(min-width: 1024px) 20vw, 50vw" className="object-cover transition-transform duration-700 group-hover:scale-110" />
              <div className="absolute inset-0 bg-gradient-to-t from-sky-950/90 via-sky-950/30 to-transparent" />
              <span className="relative mb-auto flex h-11 w-11 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/30 backdrop-blur-md">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
                  <path d={ICONS[tab.key]} />
                </svg>
              </span>
              <span className="relative font-display text-2xl font-semibold">{t(tab.label)}</span>
              <span className="relative mt-1 text-sm text-white/80">{text(tab.key)}</span>
              <span aria-hidden="true" className="relative mt-3 h-0.5 w-8 rounded-full bg-orange-300 transition-all duration-500 group-hover:w-16" />
            </Link>
          </li>
        ))}
      </ul>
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
    featured: featured.length ? <Grid cols="lg:grid-cols-3">{featured.map((p) => <li key={p.id}><ProductCard product={p} locale={locale} /></li>)}</Grid> : null,
    destinations: items.destination.length ? (
      <ul className="mt-10 grid auto-rows-[15rem] gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.destination.map((i, n) => (
          <li key={i.id} className={n === 0 ? "sm:col-span-2 sm:row-span-2" : ""}>
            <Destination href={i.linkUrl} image={imageUrl(i.imageFileId)} title={title(i)} text={summary(i)} big={n === 0} />
          </li>
        ))}
      </ul>
    ) : null,
    reasons: items.reason.length ? (
      <Grid cols="lg:grid-cols-3">
        {items.reason.map((i, n) => (
          <li key={i.id} className="rounded-3xl border border-white/10 bg-white/5 p-7 backdrop-blur-sm transition-colors hover:bg-white/10">
            <span aria-hidden="true" className="font-display text-4xl font-semibold text-orange-300">{String(n + 1).padStart(2, "0")}</span>
            <h3 className="mt-4 text-lg font-semibold text-white">{title(i)}</h3>
            <p className="mt-2 leading-relaxed text-slate-300">{summary(i)}</p>
          </li>
        ))}
      </Grid>
    ) : null,
    testimonials: items.testimonial.length ? (
      <Grid cols="lg:grid-cols-3">
        {items.testimonial.map((i) => (
          <li key={i.id} className="rounded-3xl bg-white p-8 shadow-lg shadow-slate-900/5 ring-1 ring-slate-200">
            <figure>
              <span aria-hidden="true" className="block font-display text-6xl leading-none text-orange-300">“</span>
              <blockquote className="-mt-2 text-lg leading-relaxed text-slate-700">{summary(i)}</blockquote>
              <figcaption className="mt-5 border-t border-slate-100 pt-4 font-semibold text-sky-950">{title(i)}</figcaption>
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
      <div className="mt-4 flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
        <p className="max-w-xl text-lg text-white/85">{text("signupText")}</p>
        <Link href="/signup" className="rounded-full bg-orange-300 px-8 py-3.5 font-semibold text-sky-950 shadow-lg shadow-black/20 transition hover:bg-orange-200">{t("Sign up")}</Link>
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
          <div className="relative z-10 mx-auto -mt-28 max-w-7xl px-4 pb-6 sm:px-6">
            <SearchPanel today={todayMY()} locale={locale} />
          </div>
        </>
      ) : (
        // The welcome and the search form fit on one screen together, over the moving globe.
        <section className="relative isolate text-white">
          <HeroArt />
          <div className="mx-auto flex max-w-7xl flex-col justify-center gap-6 px-4 py-10 sm:px-6 lg:min-h-[calc(100dvh-4.5rem)] lg:py-8">
            <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
              <div>
                <p className="flex animate-rise items-center gap-3 text-xs font-semibold uppercase tracking-[0.3em] text-orange-300">
                  <span aria-hidden="true" className="h-px w-10 bg-orange-300" />East West Travel
                </p>
                <h1 className="mt-4 max-w-3xl animate-rise bg-gradient-to-r from-white via-white to-orange-200 bg-clip-text pb-1 text-4xl font-semibold leading-[1.08] text-transparent [animation-delay:120ms] sm:text-5xl lg:text-[3.4rem]">{text("heroTitle")}</h1>
                <p className="mt-4 max-w-2xl animate-rise text-lg leading-relaxed text-white/75 [animation-delay:240ms]">{text("heroText")}</p>
              </div>
              {spotlight ? (
                <div aria-hidden="true" className="relative hidden h-44 lg:block">
                  <Link href={`/products/${spotlight.slug}`} tabIndex={-1} className="hero-bob absolute right-0 top-0 flex w-[22rem] items-center gap-4 rounded-2xl border border-white/15 bg-white/10 p-3 pr-5 shadow-2xl shadow-black/30 backdrop-blur-xl transition-colors hover:bg-white/15">
                    <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-sky-800">
                      {spotlight.imageFileId ? <Image src={imageUrl(spotlight.imageFileId)!} alt="" fill sizes="80px" className="object-cover" /> : null}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-orange-300">{t("Featured escape")}</span>
                      <span className="mt-1 line-clamp-2 block text-sm font-semibold leading-snug">{pick(locale, spotlight.en?.title ?? "", spotlight.ms?.title ?? null)}</span>
                      {spotlight.priceFrom !== null ? <span className="mt-1 block text-sm text-orange-200">{t("From {price}", { price: formatMoney(spotlight.priceFrom, spotlight.currency) })}</span> : null}
                    </span>
                  </Link>
                  <Link href="/sos" tabIndex={-1} className="hero-bob absolute bottom-0 right-16 flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 py-2 pl-3 pr-4 text-sm font-medium shadow-xl shadow-black/20 backdrop-blur-xl [animation-delay:-3s]">
                    <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 motion-safe:animate-ping" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" /></span>
                    {t("SOS numbers for every trip")}
                  </Link>
                </div>
              ) : null}
            </div>
            <div className="animate-rise [animation-delay:360ms]">
              <SearchPanel today={todayMY()} locale={locale} />
            </div>
          </div>
        </section>
      )}
      {shown.map((key, i) => {
        const dark = key === "reasons" || key === "signup";
        const tone = key === "reasons" ? "bg-sky-950 text-white" : key === "signup" ? "" : i % 2 ? "bg-slate-50" : "";
        const heading = (
          <div className="flex flex-col gap-3">
            <span aria-hidden="true" className="h-0.5 w-12 rounded-full bg-orange-400" />
            <h2 id={`section-${key}`} className={`text-3xl font-semibold sm:text-4xl ${dark ? "text-white" : "text-sky-950"}`}>{text(`${key}Title` as TextKey)}</h2>
          </div>
        );
        if (key === "signup") {
          return (
            <section key={key} aria-labelledby={`section-${key}`} className="px-4 py-16 sm:px-6">
              <div className="relative isolate mx-auto max-w-7xl overflow-hidden rounded-[2rem] px-6 py-14 sm:px-14 sm:py-20">
                <Image src="/images/flight.jpg" alt="" fill sizes="(min-width: 1280px) 1280px, 100vw" className="-z-10 object-cover" />
                <div className="absolute inset-0 -z-10 bg-gradient-to-r from-sky-950/95 via-sky-950/80 to-sky-900/40" />
                {heading}
                {sections[key]}
              </div>
            </section>
          );
        }
        return (
          <section key={key} aria-labelledby={`section-${key}`} className={`relative overflow-hidden ${tone}`}>
            {key === "reasons" ? <div aria-hidden="true" className="absolute -left-40 top-0 h-[30rem] w-[30rem] rounded-full bg-sky-800/40 blur-3xl" /> : null}
            <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
              {heading}
              {sections[key]}
            </div>
          </section>
        );
      })}
    </main>
  );
}

/** A destination photo with its name on it. The first one is shown bigger. */
function Destination({ href, image, title, text, big }: { href: string | null; image: string | null; title: string; text: string; big: boolean }) {
  const inside = (
    <>
      {image ? <Image src={image} alt="" fill sizes={big ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 25vw, 50vw"} className="object-cover transition-transform duration-700 group-hover:scale-110" /> : null}
      <div className="absolute inset-0 bg-gradient-to-t from-sky-950/85 via-sky-950/20 to-transparent" />
      <div className="relative">
        <h3 className={`font-display font-semibold ${big ? "text-3xl sm:text-4xl" : "text-2xl"}`}>{title}</h3>
        {text ? <p className={`mt-1 text-white/80 ${big ? "max-w-md" : "line-clamp-2 text-sm"}`}>{text}</p> : null}
      </div>
    </>
  );
  const style = "group relative flex h-full flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-br from-sky-800 to-sky-950 p-6 text-white shadow-lg shadow-slate-900/10";
  return href ? <Link href={href} className={style}>{inside}</Link> : <div className={style}>{inside}</div>;
}

function Grid({ cols, children }: { cols: string; children: React.ReactNode }) {
  return <ul className={`mt-10 grid gap-6 sm:grid-cols-2 ${cols}`}>{children}</ul>;
}
