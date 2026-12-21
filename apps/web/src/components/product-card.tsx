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
      <div className="relative aspect-[16/10] bg-gradient-to-br from-sky-800 to-sky-600">
        {image ? <Image src={image} alt="" fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-cover" /> : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="font-semibold group-hover:text-sky-800">{title}</h3>
        {text ? <p className="line-clamp-3 text-sm text-slate-600">{text}</p> : null}
        {note ? <p className="mt-auto pt-2 text-sm font-semibold text-sky-900">{note}</p> : null}
      </div>
    </>
  );
  const style = "group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white";
  return href ? <Link href={href} className={`${style} hover:border-sky-700 hover:shadow-md`}>{inside}</Link> : <div className={style}>{inside}</div>;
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
