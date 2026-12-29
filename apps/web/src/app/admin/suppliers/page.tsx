import Link from "next/link";
import { requireStaff } from "@/lib/auth/current";
import { CONNECTIONS, listSuppliers, PRODUCT_TYPES } from "@/lib/suppliers/admin";

const label = (list: readonly (readonly [string, string])[], v: string) => list.find(([k]) => k === v)?.[1] ?? v;

export default async function SuppliersPage() {
  await requireStaff("suppliers.manage");
  const rows = await listSuppliers();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Suppliers</h1>
        <Link href="/admin/suppliers/new" className="rounded-full bg-sky-900 px-5 py-2 text-sm font-semibold text-white">Add a supplier</Link>
      </div>
      <p className="-mt-4 text-sm text-slate-600">Airlines, hotels and local partners. Manual suppliers are confirmed by staff; online suppliers get bookings through their system. API keys are kept in the server settings, never here.</p>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Name", "Connection", "Supplies", "Contact", "Products", "Bookings", "Status"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ supplier: s, products, bookings }) => (
              <tr key={s.id} className="border-t border-slate-100 align-top">
                <td className="px-4 py-2"><Link href={`/admin/suppliers/${s.id}`} className="text-sky-800 underline">{s.name}</Link></td>
                <td className="px-4 py-2">{label(CONNECTIONS, s.connection).split(":")[0]}</td>
                <td className="px-4 py-2">{s.productTypes.map((t) => label(PRODUCT_TYPES, t)).join(", ")}</td>
                <td className="px-4 py-2">{s.contactName ?? ""}{s.contactEmail ? <span className="block text-slate-500">{s.contactEmail}</span> : null}{s.contactPhone ? <span className="block text-slate-500">{s.contactPhone}</span> : null}</td>
                <td className="px-4 py-2 tabular-nums">{products ?? 0}</td>
                <td className="px-4 py-2 tabular-nums">{bookings ?? 0}</td>
                <td className="px-4 py-2">{s.isActive ? "Active" : <span className="text-amber-800">Stopped</span>}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">No suppliers yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
