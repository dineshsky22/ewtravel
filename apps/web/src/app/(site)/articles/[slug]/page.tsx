import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { imageUrl } from "@/components/product-card";
import { getArticle } from "@/lib/content/items";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [article, locale] = await Promise.all([getArticle((await params).slug), getLocale()]);
  if (!article) return {};
  const title = pick(locale, article.titleEn, article.titleMs);
  const description = pick(locale, article.summaryEn, article.summaryMs);
  const image = imageUrl(article.imageFileId);
  return {
    title: `${title} | EW Travel`, description, alternates: { canonical: `/articles/${article.slug}` },
    openGraph: { title, description, type: "article", ...(image ? { images: [image] } : {}) },
  };
}

export default async function ArticlePage({ params }: Props) {
  const [article, locale] = await Promise.all([getArticle((await params).slug), getLocale()]);
  if (!article) notFound();
  const image = imageUrl(article.imageFileId);
  return (
    <main id="main" className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{pick(locale, article.titleEn, article.titleMs)}</h1>
      <p className="mt-4 text-lg text-slate-600">{pick(locale, article.summaryEn, article.summaryMs)}</p>
      {image ? <div className="relative mt-8 aspect-video overflow-hidden rounded-xl"><Image src={image} alt="" fill sizes="(min-width: 768px) 720px, 100vw" className="object-cover" /></div> : null}
      <div className="mt-8 flex flex-col gap-5 leading-7 text-slate-800">
        {pick(locale, article.bodyEn, article.bodyMs).split(/\r?\n\s*\r?\n/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
      </div>
    </main>
  );
}
