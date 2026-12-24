import type { Metadata } from "next";
import { imageUrl, PhotoCard } from "@/components/product-card";
import { listArticles } from "@/lib/content/items";
import { getSettings, textReader } from "@/lib/content/settings";
import { makeT, pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export const metadata: Metadata = { title: "Travel articles | EW Travel", alternates: { canonical: "/articles" } };

export default async function ArticlesPage() {
  const [locale, settings, articles] = await Promise.all([getLocale(), getSettings(), listArticles()]);
  return (
    <main id="main" className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">{textReader(settings, locale)("articlesTitle")}</h1>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((a) => (
          <li key={a.id}>
            <PhotoCard href={`/articles/${a.slug}`} image={imageUrl(a.imageFileId)} title={pick(locale, a.titleEn, a.titleMs)} text={pick(locale, a.summaryEn, a.summaryMs)} note={makeT(locale)("Read more")} />
          </li>
        ))}
      </ul>
    </main>
  );
}
