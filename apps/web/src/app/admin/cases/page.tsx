import Link from "next/link";
import { CaseBadge } from "@/components/booking-parts";
import { requireStaff } from "@/lib/auth/current";
import { CASE_KIND, dateTimeMY } from "@/lib/bookings/labels";
import { listCases } from "@/lib/bookings/service";

export default async function CasesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("cases.manage");
  const closed = (await searchParams).show === "answered";
  const rows = await listCases(!closed);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Cancellation and change requests</h1>
      <nav className="flex gap-4 text-sm">
        <Link href="/admin/cases" aria-current={closed ? undefined : "page"} className="text-sky-800 underline aria-[current]:font-semibold aria-[current]:no-underline">Waiting</Link>
        <Link href="/admin/cases?show=answered" aria-current={closed ? "page" : undefined} className="text-sky-800 underline aria-[current]:font-semibold aria-[current]:no-underline">Answered</Link>
      </nav>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Case", "Booking", "Customer", "Request", "Status", "Handled by", "Received"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-slate-100">
                <td className="whitespace-nowrap px-4 py-2">{c.caseNumber}</td>
                <td className="px-4 py-2"><Link href={`/admin/bookings/${c.reference}`} className="whitespace-nowrap text-sky-800 underline">{c.reference}</Link></td>
                <td className="px-4 py-2">{c.contactName}</td>
                <td className="px-4 py-2">{CASE_KIND[c.kind]}</td>
                <td className="px-4 py-2"><CaseBadge status={c.status} /></td>
                <td className="px-4 py-2">{c.assignee ?? "—"}</td>
                <td className="px-4 py-2">{dateTimeMY(c.createdAt)}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">No requests.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
