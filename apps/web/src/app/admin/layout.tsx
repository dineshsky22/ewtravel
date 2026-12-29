import type { Metadata } from "next";
import Link from "next/link";
import { logOut } from "@/app/actions/auth";
import { requireStaff } from "@/lib/auth/current";
import type { Permission } from "@/lib/auth/permissions";

export const metadata: Metadata = { title: "Staff admin | EW Travel" };

const NAV: { href: string; label: string; permission: Permission }[] = [
  { href: "/admin", label: "Dashboard", permission: "admin.access" },
  { href: "/admin/bookings", label: "Bookings", permission: "bookings.read" },
  { href: "/admin/cases", label: "Requests", permission: "cases.manage" },
  { href: "/admin/enquiries", label: "Quotation requests", permission: "enquiries.manage" },
  { href: "/admin/organisations", label: "Organisations", permission: "corporate.manage" },
  { href: "/admin/travel-requests", label: "Travel requests", permission: "corporate.manage" },
  { href: "/admin/quotations", label: "Quotations", permission: "corporate.manage" },
  { href: "/admin/tenders", label: "RFQ and tenders", permission: "corporate.manage" },
  { href: "/admin/groups", label: "Groups", permission: "corporate.manage" },
  { href: "/admin/payments", label: "Payments", permission: "payments.read" },
  { href: "/admin/reports/flights", label: "Flight sales", permission: "reports.read" },
  { href: "/admin/products", label: "Products", permission: "products.manage" },
  { href: "/admin/suppliers", label: "Suppliers", permission: "suppliers.manage" },
  { href: "/admin/promotions", label: "Promotions", permission: "promotions.manage" },
  { href: "/admin/content", label: "Homepage content", permission: "content.manage" },
  { href: "/admin/sos", label: "SOS numbers", permission: "sos.manage" },
  { href: "/admin/users?kind=customer", label: "Customers", permission: "users.read" },
  { href: "/admin/users?kind=staff", label: "Staff", permission: "users.read" },
  { href: "/admin/roles", label: "Roles", permission: "admin.access" },
  { href: "/admin/audit", label: "Audit log", permission: "audit.read" },
];

// This check only decides what the layout shows. Every page and action checks access again.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  return (
    <div className="flex min-h-dvh">
      <aside className="flex w-56 shrink-0 flex-col gap-6 bg-slate-900 px-4 py-6 text-slate-100">
        <Link href="/admin" className="text-lg font-semibold">EW Travel admin</Link>
        <nav className="flex flex-col gap-1 text-sm">
          {NAV.filter((n) => user.permissions.has(n.permission)).map((n) => (
            <Link key={n.href} href={n.href} className="rounded px-2 py-1.5 hover:bg-slate-800">{n.label}</Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 text-sm">
          <p className="text-slate-400">{user.fullName}</p>
          <Link href="/account" className="hover:underline">My password</Link>
          <form action={logOut}>
            <button type="submit" className="hover:underline">Log out</button>
          </form>
        </div>
      </aside>
      <main className="flex-1 overflow-x-auto bg-slate-50 px-8 py-8">{children}</main>
    </div>
  );
}
