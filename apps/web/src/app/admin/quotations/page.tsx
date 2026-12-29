import Link from "next/link";
import { requireStaff } from "@/lib/auth/current";
import { dateMY, dateTimeMY } from "@/lib/bookings/labels";
import { QUOTATION_STATUSES, labelOf } from "@/lib/corporate/labels";
import { listQuotations } from "@/lib/corporate/quotations";
import { formatMoney } from "@/lib/money";

const TABS = [["open", "Draft and sent"], ["accepted", "Accepted"], ["all", "All"]] as const;

export default async function QuotationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("corporate.manage");
  const show = (await searchParams).show;
  const status = show === "all" || show === "accepted" ? show : "open";
  const rows = await listQuotations(status);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Quotations</h1>
      <p className="-mt-4 text-sm text-slate-600">Made from an approved travel request or a quotation request. Every change is a new version; earlier versions are kept.</p>
      <nav className="flex flex-wrap gap-4 text-sm">
        {TABS.map(([key, label]) => (
          <Link key={key} href={key === "open" ? "/admin/quotations" : `/admin/quotations?show=${key}`} aria-current={status === key ? "page" : undefined}
            className="text-sky-800 underline aria-[current]:font-semibold aria-[current]:no-underline">{label}</Link>
        ))}
      </nav>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Number", "For", "Title", "Version", "Total", "Valid until", "Status", "Changed"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ quotation: q, organisation, total, currency, title, validUntil }) => (
              <tr key={q.id} className="border-t border-slate-100">
                <td className="whitespace-nowrap px-4 py-2"><Link href={`/admin/quotations/${q.number}`} className="text-sky-800 underline">{q.number}</Link></td>
                <td className="px-4 py-2">{organisation ?? q.contactName}</td>
                <td className="px-4 py-2">{title}</td>
                <td className="px-4 py-2 tabular-nums">{q.latestVersion}</td>
                <td className="whitespace-nowrap px-4 py-2 tabular-nums">{total !== null ? formatMoney(total, currency ?? "MYR") : "—"}</td>
                <td className="whitespace-nowrap px-4 py-2">{validUntil ? dateMY(new Date(`${validUntil}T00:00:00+08:00`)) : "—"}</td>
                <td className="px-4 py-2">{labelOf(QUOTATION_STATUSES, q.status)}</td>
                <td className="whitespace-nowrap px-4 py-2">{dateTimeMY(q.updatedAt)}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={8} className="px-4 py-6 text-center text-slate-500">No quotations.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-slate-600">To start one, open an approved <Link href="/admin/travel-requests" className="text-sky-800 underline">travel request</Link> or a <Link href="/admin/enquiries" className="text-sky-800 underline">quotation request</Link>.</p>
    </div>
  );
}
