import { asc, ne } from "drizzle-orm";
import Link from "next/link";
import { FormMessage } from "@/components/form";
import { getDb } from "@/db/client";
import { contentItems } from "@/db/schema";
import { requireStaff } from "@/lib/auth/current";
import { dateTimeMY } from "@/lib/bookings/labels";
import { CONTENT_KINDS, type ContentKind } from "@/lib/content/definitions";
import type { ContentItem } from "@/lib/content/items";

/** What a visitor sees right now, which depends on the dates as well as the status. */
function state(item: ContentItem, now: Date) {
  if (item.status === "archived") return "Archived";
  if (item.status === "draft") return "Draft";
  if (item.expiresAt && item.expiresAt <= now) return `Expired ${dateTimeMY(item.expiresAt)}`;
  if (item.publishAt && item.publishAt > now) return `Starts ${dateTimeMY(item.publishAt)}`;
  return item.expiresAt ? `Live until ${dateTimeMY(item.expiresAt)}` : "Live";
}

// Banners, testimonials and articles are not shown on the website, so staff do not add them.
const HIDDEN_KINDS: ContentKind[] = ["banner", "testimonial", "article"];

export default async function ContentPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireStaff("content.manage");
  const params = await searchParams;
  const archived = params.archived === "1";
  const items = await getDb().select().from(contentItems).where(archived ? undefined : ne(contentItems.status, "archived")).orderBy(asc(contentItems.position), asc(contentItems.createdAt));
  const now = new Date();
  const button = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50";
  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-2xl font-semibold">Homepage content</h1>
        <Link href="/preview" className={button}>Preview</Link>
        <Link href="/admin/content/settings" className={button}>Texts, sections, social, SEO and analytics</Link>
      </div>
      {params.saved ? <FormMessage success="Saved." /> : null}
      {(Object.entries(CONTENT_KINDS) as [ContentKind, (typeof CONTENT_KINDS)[ContentKind]][]).filter(([kind]) => !HIDDEN_KINDS.includes(kind)).map(([kind, info]) => (
        <section key={kind}>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{info.label}</h2>
            <Link href={`/admin/content/new?kind=${kind}`} className="text-sm text-sky-800 underline">Add {info.one}</Link>
          </div>
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {items.filter((i) => i.kind === kind).map((i) => (
              <li key={i.id} className="flex items-center gap-4 px-4 py-3 text-sm">
                <span className="w-8 tabular-nums text-slate-500">{i.position}</span>
                <Link href={`/admin/content/${i.id}`} className="flex-1 text-sky-800 underline">{i.titleEn}</Link>
                {i.titleMs ? null : <span className="text-slate-500">No Bahasa Malaysia</span>}
                <span className="text-slate-600">{state(i, now)}</span>
              </li>
            ))}
            {items.some((i) => i.kind === kind) ? null : <li className="px-4 py-3 text-sm text-slate-500">None yet. The section stays hidden.</li>}
          </ul>
        </section>
      ))}
      <section>
        <h2 className="text-lg font-semibold">Featured products</h2>
        <p className="mt-1 text-sm text-slate-600">
          Tick “Show in Featured” on a product.{" "}
          {actor.permissions.has("products.manage") ? <Link href="/admin/products" className="text-sky-800 underline">Open products</Link> : null}
        </p>
      </section>
      <Link href={archived ? "/admin/content" : "/admin/content?archived=1"} className="text-sm text-sky-800 underline">{archived ? "Hide archived" : "Show archived"}</Link>
    </div>
  );
}
