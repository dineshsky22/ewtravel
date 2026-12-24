import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { products, productTranslations, suppliers } from "@/db/schema";
import { requireStaff } from "@/lib/auth/current";
import type { ProductDetails } from "@/lib/bookings/service";
import { isUuid } from "@/lib/validate";
import { itineraryText, priceTypesText } from "@/lib/packages";
import { ProductForm } from "./form";

/** /admin/products/new adds a product; /admin/products/<id> edits one. */
export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("products.manage");
  const { id } = await params;
  const db = getDb();
  const [product] = isUuid(id) ? await db.select().from(products).where(eq(products.id, id)) : [];
  if (!product && id !== "new") notFound();
  const [words, supplierList] = await Promise.all([
    product ? db.select().from(productTranslations).where(eq(productTranslations.productId, product.id)) : [],
    db.select({ id: suppliers.id, name: suppliers.name, connection: suppliers.connection }).from(suppliers).where(eq(suppliers.isActive, true)).orderBy(asc(suppliers.name)),
  ]);
  const en = words.find((w) => w.locale === "en");
  const ms = words.find((w) => w.locale === "ms");
  const d = (product?.details ?? {}) as ProductDetails;
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <Link href="/admin/products" className="text-sm text-sky-800 underline">Back to products</Link>
        <h1 className="mt-2 text-2xl font-semibold">{product ? "Edit product" : "Add product"}</h1>
        {product?.status === "published" ? <Link href={`/products/${product.slug}`} className="text-sm text-sky-800 underline">See it on the website</Link> : null}
      </div>
      <ProductForm
        id={product?.id ?? ""}
        imageId={product?.imageFileId ?? null}
        suppliers={supplierList.map((s) => [s.id, `${s.name} (${s.connection})`] as const)}
        initial={{
          titleEn: en?.title ?? "", titleMs: ms?.title ?? "", summaryEn: en?.summary ?? "", summaryMs: ms?.summary ?? "",
          descriptionEn: en?.description ?? "", descriptionMs: ms?.description ?? "",
          type: product?.type ?? "package", bookingMode: product?.bookingMode ?? "book_now", status: product?.status ?? "draft", slug: product?.slug ?? "",
          price: product?.priceFrom == null ? "" : (product.priceFrom / 100).toFixed(2), supplierId: product?.supplierId ?? "", affiliateUrl: d.affiliateUrl ?? "",
          featuredPosition: String(product?.featuredPosition ?? 0), isFeatured: product?.isFeatured ? "on" : "",
          inclusions: d.inclusions?.join("\n") ?? "", cancellationPolicy: d.cancellationPolicy ?? "", unit: d.unit ?? "person",
          depositPercent: d.depositPercent ? String(d.depositPercent) : "", balanceDaysBefore: String(d.balanceDaysBefore ?? 30),
          category: d.category ?? "", destination: d.destination ?? "", days: d.days ? String(d.days) : "", nights: d.nights !== undefined ? String(d.nights) : "",
          itinerary: itineraryText(d.itinerary), exclusions: d.exclusions?.join("\n") ?? "", priceTypes: priceTypesText(d.priceTypes), departures: d.departures?.join("\n") ?? "",
        }}
      />
    </div>
  );
}
