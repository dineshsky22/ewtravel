import "server-only";
import { and, asc, desc, eq, gt, isNull, lte, ne, or } from "drizzle-orm";
import { getDb } from "@/db/client";
import { contentItems, products, productTranslations } from "@/db/schema";
import type { ContentKind } from "./definitions";
import type { SearchTab } from "@/lib/search";

export type ContentItem = typeof contentItems.$inferSelect;

/** Published and inside its dates. A preview also shows drafts, and can look at another moment. */
function visible(preview: boolean, at: Date) {
  return and(
    preview ? ne(contentItems.status, "archived") : eq(contentItems.status, "published"),
    or(isNull(contentItems.publishAt), lte(contentItems.publishAt, at)),
    or(isNull(contentItems.expiresAt), gt(contentItems.expiresAt, at)),
  );
}

export async function homepageItems(preview = false, at = new Date()) {
  const rows = await getDb().select().from(contentItems).where(visible(preview, at)).orderBy(asc(contentItems.position), desc(contentItems.createdAt));
  const of = (kind: ContentKind, max: number) => rows.filter((r) => r.kind === kind).slice(0, max);
  return {
    banner: of("banner", 8), offer: of("offer", 6), destination: of("destination", 8),
    reason: of("reason", 6), testimonial: of("testimonial", 6), article: of("article", 3),
  };
}

export async function getArticle(slug: string) {
  const [row] = await getDb().select().from(contentItems)
    .where(and(eq(contentItems.kind, "article"), eq(contentItems.slug, slug), visible(false, new Date())));
  return row ?? null;
}

export async function listArticles() {
  return getDb().select().from(contentItems).where(and(eq(contentItems.kind, "article"), visible(false, new Date())))
    .orderBy(asc(contentItems.position), desc(contentItems.createdAt)).limit(100);
}

// ---------- Published products ----------

export type ProductCard = Awaited<ReturnType<typeof listProducts>>[number];

/** Published products with both languages, one row each. */
export async function listProducts(filter: { featured?: boolean; type?: SearchTab; limit?: number }) {
  const db = getDb();
  const type = filter.type && ({ flights: "flight", hotels: "hotel", packages: "package", activities: "activity", transport: "transport" } as const)[filter.type];
  const rows = await db.select().from(products)
    .where(and(eq(products.status, "published"), filter.featured ? eq(products.isFeatured, true) : undefined, type ? eq(products.type, type) : undefined))
    .orderBy(...(filter.featured ? [asc(products.featuredPosition)] : []), desc(products.createdAt)).limit(filter.limit ?? 60);
  return withTitles(rows);
}

export async function getPublishedProduct(slug: string) {
  const rows = await getDb().select().from(products).where(and(eq(products.slug, slug), eq(products.status, "published")));
  return (await withTitles(rows))[0] ?? null;
}

async function withTitles(rows: (typeof products.$inferSelect)[]) {
  if (!rows.length) return [];
  const all = await getDb().select().from(productTranslations).where(or(...rows.map((r) => eq(productTranslations.productId, r.id))));
  return rows.map((r) => ({
    ...r,
    en: all.find((t) => t.productId === r.id && t.locale === "en") ?? null,
    ms: all.find((t) => t.productId === r.id && t.locale === "ms") ?? null,
  }));
}
