import { and, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { FormMessage } from "@/components/form";
import { getDb } from "@/db/client";
import { products, productTranslations, suppliers } from "@/db/schema";
import { requireStaff } from "@/lib/auth/current";
import { formatMoney } from "@/lib/money";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("products.manage");
  const rows = await getDb()
    .select({ product: products, title: productTranslations.title, supplier: suppliers.name })
    .from(products)
    .leftJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, "en")))
    .leftJoin(suppliers, eq(suppliers.id, products.supplierId))
    .orderBy(desc(products.createdAt)).limit(500);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Products</h1>
        <Link href="/admin/products/new" className="rounded-md bg-sky-800 px-3 py-2 text-sm font-medium text-white hover:bg-sky-900">Add product</Link>
      </div>
      {(await searchParams).saved ? <FormMessage success="Saved." /> : null}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Product", "Type", "Price", "Supplier", "Status", "Featured"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ product: p, title, supplier }) => (
              <tr key={p.id} className="border-t border-slate-100">
                <td className="px-4 py-2"><Link href={`/admin/products/${p.id}`} className="text-sky-800 underline">{title ?? p.slug}</Link></td>
                <td className="px-4 py-2">{p.type}</td>
                <td className="whitespace-nowrap px-4 py-2 tabular-nums">{p.priceFrom === null ? "—" : formatMoney(p.priceFrom, p.currency)}</td>
                <td className="px-4 py-2">{supplier ?? "EW Travel"}</td>
                <td className="px-4 py-2">{p.status}</td>
                <td className="px-4 py-2">{p.isFeatured ? "Yes" : ""}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No products yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
