import type { MetadataRoute } from "next";
import { listArticles, listProducts } from "@/lib/content/items";
import { siteUrl } from "@/lib/mailer";
import { SEARCH_TABS } from "@/lib/search";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, articles] = await Promise.all([listProducts({ limit: 5000 }), listArticles()]);
  const base = siteUrl();
  return [
    { url: `${base}/` },
    ...SEARCH_TABS.map((t) => ({ url: `${base}/${t.key}` })),
    { url: `${base}/corporate` },
    { url: `${base}/sos` },
    { url: `${base}/assistant` },
    { url: `${base}/articles` },
    ...products.map((p) => ({ url: `${base}/products/${p.slug}`, lastModified: p.updatedAt })),
    ...articles.map((a) => ({ url: `${base}/articles/${a.slug}`, lastModified: a.updatedAt })),
  ];
}
