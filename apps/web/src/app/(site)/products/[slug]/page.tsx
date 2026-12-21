import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { imageUrl } from "@/components/product-card";
import type { ProductDetails } from "@/lib/bookings/service";
import { getPublishedProduct } from "@/lib/content/items";
import { makeT, pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { formatMoney } from "@/lib/money";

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
  return (
    <main id="main" className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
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
