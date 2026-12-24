import Image from "next/image";
import Link from "next/link";
import type { ProductCard as Product } from "@/lib/content/items";
import { makeT, pick, type Locale } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";

export const imageUrl = (fileId: string | null) => (fileId ? `/media/${fileId}` : null);

/** A card with an optional photo. Used for products, offers, destinations and articles. */
export function PhotoCard({ href, image, title, text, note }: { href: string | null; image: string | null; title: string; text: string; note?: string }) {
  const inside = (
    <>
      <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-sky-800 via-sky-900 to-sky-950">
        {image ? (
          <Image src={image} alt="" fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
        ) : (
          <svg aria-hidden="true" viewBox="0 0 40 40" className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 opacity-40">
            <circle cx="20" cy="20" r="14.5" fill="none" strokeWidth="1" className="stroke-orange-300" />
            <path d="M20 7l3.2 13L20 33l-3.2-13z" className="fill-orange-300" />
            <path d="M7 20l13-3.2L33 20l-13 3.2z" className="fill-white" />
          </svg>
        )}
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/25 to-transparent" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <h3 className="font-display text-lg font-semibold leading-snug text-sky-950 transition-colors group-hover:text-sky-700">{title}</h3>
        {text ? <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">{text}</p> : null}
        {note ? (
          <p className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-semibold text-sky-900">
            {note}
            <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-50 text-orange-600 transition-all group-hover:translate-x-1 group-hover:bg-orange-100">→</span>
          </p>
        ) : null}
      </div>
    </>
  );
  const style = "group flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-md shadow-slate-900/5 ring-1 ring-slate-200/80 transition-all duration-300";
  return href ? <Link href={href} className={`${style} hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/10`}>{inside}</Link> : <div className={style}>{inside}</div>;
}

export function ProductCard({ product, locale }: { product: Product; locale: Locale }) {
  const t = makeT(locale);
  return (
    <PhotoCard
      href={`/products/${product.slug}`}
      image={imageUrl(product.imageFileId)}
      title={pick(locale, product.en?.title ?? "", product.ms?.title ?? null)}
      text={pick(locale, product.en?.summary ?? null, product.ms?.summary ?? null)}
      note={product.priceFrom === null ? undefined : t("From {price}", { price: formatMoney(product.priceFrom, product.currency) })}
    />
  );
}
