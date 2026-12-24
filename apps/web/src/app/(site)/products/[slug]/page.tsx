import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { imageUrl } from "@/components/product-card";
import type { ProductDetails } from "@/lib/bookings/service";
import { getPublishedProduct } from "@/lib/content/items";
import { makeT, pick, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { formatMoney } from "@/lib/money";
import { PackageEnquiryForm } from "@/components/packages/package-enquiry";
import { getCurrentUser } from "@/lib/auth/current";
import { categoryLabel } from "@/lib/packages";
import { todayMY } from "@/lib/search";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [product, locale] = await Promise.all([getPublishedProduct((await params).slug), getLocale()]);
  if (!product) return {};
  const title = pick(locale, product.en?.title ?? "", product.ms?.title ?? null);
  const description = pick(locale, product.en?.summary ?? null, product.ms?.summary ?? null);
  const image = imageUrl(product.imageFileId);
  return {
    title: `${title} | EW Travel`, description, alternates: { canonical: `/products/${product.slug}` },
    openGraph: { title, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function ProductPage({ params }: Props) {
  const [product, locale] = await Promise.all([getPublishedProduct((await params).slug), getLocale()]);
  if (!product) notFound();
  const t = makeT(locale);
  const details = product.details as ProductDetails;
  const image = imageUrl(product.imageFileId);
  const button = "rounded-md bg-orange-600 px-5 py-3 text-center font-semibold text-white hover:bg-orange-700";
  if (product.type === "package") return <PackageView product={product} locale={locale} image={image} />;
  return (
    <main id="main" className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[2fr_1fr]">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{pick(locale, product.en?.title ?? "", product.ms?.title ?? null)}</h1>
          <p className="mt-3 text-lg text-slate-600">{pick(locale, product.en?.summary ?? null, product.ms?.summary ?? null)}</p>
          {image ? <div className="relative mt-6 aspect-video overflow-hidden rounded-xl"><Image src={image} alt="" fill preload sizes="(min-width: 1024px) 720px, 100vw" className="object-cover" /></div> : null}
          <p className="mt-6 whitespace-pre-line leading-7">{pick(locale, product.en?.description ?? null, product.ms?.description ?? null)}</p>
          {details.inclusions?.length ? (
            <>
              <h2 className="mt-8 text-xl font-semibold">{t("What is included")}</h2>
              <ul className="mt-3 list-disc space-y-1 pl-5">{details.inclusions.map((x) => <li key={x}>{x}</li>)}</ul>
            </>
          ) : null}
          {details.cancellationPolicy ? (
            <>
              <h2 className="mt-8 text-xl font-semibold">{t("Cancellation policy")}</h2>
              <p className="mt-3 whitespace-pre-line">{details.cancellationPolicy}</p>
            </>
          ) : null}
        </div>
        <aside className="flex h-fit flex-col gap-4 rounded-xl border border-slate-200 p-6 shadow-sm">
          {product.priceFrom === null ? null : (
            <p>
              <span className="text-2xl font-bold">{formatMoney(product.priceFrom, product.currency)}</span>{" "}
              {details.unit ? <span className="text-slate-600">{t("per {unit}", { unit: t(details.unit) })}</span> : null}
            </p>
          )}
          {details.affiliateUrl ? (
            <a href={details.affiliateUrl} target="_blank" rel="noopener noreferrer sponsored" className={button}>{t("Book on partner site")}</a>
          ) : product.bookingMode === "book_now" && product.priceFrom !== null ? (
            <Link href={`/book/${product.slug}`} className={button}>{t("Book now")}</Link>
          ) : (
            <p className="text-slate-600">{t("This product is priced on request. Contact our team to book it.")}</p>
          )}
        </aside>
      </div>
    </main>
  );
}

type Loaded = NonNullable<Awaited<ReturnType<typeof getPublishedProduct>>>;

/** The holiday package page: itinerary, what is and is not included, prices, dates, and Book now, Quote or Enquire. */
async function PackageView({ product, locale, image }: { product: Loaded; locale: Locale; image: string | null }) {
  const t = makeT(locale);
  const user = await getCurrentUser();
  const d = product.details as ProductDetails;
  const title = pick(locale, product.en?.title ?? "", product.ms?.title ?? null);
  const today = todayMY();
  const departures = (d.departures ?? []).filter((x) => x >= today);
  const day = (x: string) => new Date(`${x}T00:00:00Z`).toLocaleDateString(locale === "ms" ? "ms-MY" : "en-MY", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const bookable = product.bookingMode === "book_now" && product.priceFrom !== null && !d.affiliateUrl;
  const defaults = user?.kind === "customer" ? { contactName: user.fullName, email: user.email, phone: user.phone ?? undefined } : {};
  return (
    <main id="main" className="w-full">
      <section className="relative isolate overflow-hidden bg-sky-900 text-white">
        {image ? <Image src={image} alt="" fill preload sizes="100vw" className="-z-10 object-cover opacity-45" /> : null}
        <div className="-z-10 absolute inset-0 bg-gradient-to-t from-sky-950/90 via-sky-900/40 to-transparent" />
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-24 sm:px-6">
          <p className="flex flex-wrap gap-2 text-sm">
            {d.category ? <span className="rounded-full bg-orange-600 px-3 py-1 font-medium">{t(categoryLabel(d.category))}</span> : null}
            {d.destination ? <span className="rounded-full bg-white/15 px-3 py-1">{d.destination}</span> : null}
            {d.days ? <span className="rounded-full bg-white/15 px-3 py-1">{t("{days} days, {nights} nights", { days: d.days, nights: d.nights ?? d.days - 1 })}</span> : null}
          </p>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">{title}</h1>
          <p className="mt-3 max-w-2xl text-lg text-sky-100">{pick(locale, product.en?.summary ?? null, product.ms?.summary ?? null)}</p>
        </div>
      </section>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[2fr_1fr]">
        <div className="flex flex-col gap-10">
          {pick(locale, product.en?.description ?? null, product.ms?.description ?? null) ? <p className="whitespace-pre-line leading-7">{pick(locale, product.en?.description ?? null, product.ms?.description ?? null)}</p> : null}
          {d.itinerary?.length ? (
            <section aria-labelledby="itinerary">
              <h2 id="itinerary" className="text-2xl font-semibold">{t("Day-by-day itinerary")}</h2>
              <ol className="mt-5 border-l-2 border-sky-200 pl-6" data-itinerary>
                {d.itinerary.map((x, i) => (
                  <li key={i} className="relative pb-6 last:pb-0">
                    <span className="absolute -left-[2.15rem] flex size-7 items-center justify-center rounded-full bg-sky-800 text-xs font-bold text-white">{i + 1}</span>
                    <h3 className="font-semibold">{x.title}</h3>
                    {x.text ? <p className="mt-1 whitespace-pre-line text-slate-700">{x.text}</p> : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          <section className="grid gap-6 sm:grid-cols-2">
            {d.inclusions?.length ? (
              <div className="rounded-xl bg-emerald-50 p-5">
                <h2 className="text-lg font-semibold text-emerald-900">{t("What is included")}</h2>
                <ul className="mt-3 space-y-1.5">{d.inclusions.map((x) => <li key={x} className="flex gap-2"><span aria-hidden="true" className="text-emerald-700">✓</span>{x}</li>)}</ul>
              </div>
            ) : null}
            {d.exclusions?.length ? (
              <div className="rounded-xl bg-slate-50 p-5">
                <h2 className="text-lg font-semibold">{t("Not included")}</h2>
                <ul className="mt-3 space-y-1.5">{d.exclusions.map((x) => <li key={x} className="flex gap-2"><span aria-hidden="true" className="text-slate-500">✕</span>{x}</li>)}</ul>
              </div>
            ) : null}
          </section>
          {d.priceTypes?.length ? (
            <section aria-labelledby="prices">
              <h2 id="prices" className="text-2xl font-semibold">{t("Prices")}</h2>
              <table className="mt-4 w-full overflow-hidden rounded-xl border border-slate-200 text-left">
                <tbody>
                  {d.priceTypes.map((x) => <tr key={x.key} className="border-t border-slate-100 first:border-0"><th scope="row" className="px-4 py-3 font-normal">{x.label}</th><td className="px-4 py-3 text-right font-semibold tabular-nums">{formatMoney(x.amount, product.currency)}</td></tr>)}
                </tbody>
              </table>
              <p className="mt-2 text-sm text-slate-600">{t("Per person.")}{d.depositPercent ? ` ${t("Book with a {percent}% deposit; the balance is due {days} days before departure.", { percent: d.depositPercent, days: d.balanceDaysBefore ?? 30 })}` : ""}</p>
            </section>
          ) : null}
          {departures.length ? (
            <section aria-labelledby="dates">
              <h2 id="dates" className="text-2xl font-semibold">{t("Departure dates")}</h2>
              <ul className="mt-4 flex flex-wrap gap-2">{departures.map((x) => <li key={x} className="rounded-full border border-slate-200 px-3 py-1.5 text-sm">{day(x)}</li>)}</ul>
            </section>
          ) : null}
          {d.cancellationPolicy ? (
            <section>
              <h2 className="text-2xl font-semibold">{t("Cancellation policy")}</h2>
              <p className="mt-3 whitespace-pre-line">{d.cancellationPolicy}</p>
            </section>
          ) : null}
        </div>
        <aside className="flex h-fit flex-col gap-4 rounded-xl border border-slate-200 p-6 shadow-sm lg:sticky lg:top-20">
          {product.priceFrom !== null ? (
            <p><span className="text-sm text-slate-600">{t("From")}</span><br /><span className="text-3xl font-bold">{formatMoney(product.priceFrom, product.currency)}</span> <span className="text-slate-600">{t("per person")}</span></p>
          ) : <p className="text-lg font-semibold">{t("Price on request")}</p>}
          {d.affiliateUrl ? (
            <a href={d.affiliateUrl} target="_blank" rel="noopener noreferrer sponsored" className="rounded-md bg-orange-600 px-5 py-3 text-center font-semibold text-white hover:bg-orange-700">{t("Book on partner site")}</a>
          ) : bookable ? (
            <>
              <Link href={`/book/${product.slug}`} className="rounded-md bg-orange-600 px-5 py-3 text-center font-semibold text-white hover:bg-orange-700">{t("Book now")}</Link>
              {d.depositPercent ? <p className="text-sm text-slate-600">{t("Secure your place with a {percent}% deposit.", { percent: d.depositPercent })}</p> : null}
              <details className="text-sm">
                <summary className="cursor-pointer font-medium text-sky-800">{t("Have a question? Ask us")}</summary>
                <div className="mt-3"><PackageEnquiryForm productId={product.id} mode="enquire" locale={locale} today={today} defaults={defaults} /></div>
              </details>
            </>
          ) : (
            <>
              <p className="text-sm text-slate-600">{product.bookingMode === "quote" ? t("Tell us your dates and group, and we send you a quotation.") : t("Send us your questions and our team will reply.")}</p>
              <PackageEnquiryForm productId={product.id} mode={product.bookingMode} locale={locale} today={today} defaults={defaults} />
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
