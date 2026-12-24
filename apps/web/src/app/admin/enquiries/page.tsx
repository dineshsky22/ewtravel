import Link from "next/link";
import { requireStaff } from "@/lib/auth/current";
import { dateTimeMY } from "@/lib/bookings/labels";
import { ENQUIRY_STATUSES, TRAVEL_TYPES, isOneOf, labelOf } from "@/lib/corporate/labels";
import { listEnquiries } from "@/lib/corporate/service";

const TABS = [["open", "New and in progress"], ...ENQUIRY_STATUSES.slice(2), ["all", "All"]] as const;

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("enquiries.manage");
  const show = (await searchParams).show;
  const status = show === "all" || isOneOf(ENQUIRY_STATUSES, show) ? show : "open";
  const rows = await listEnquiries(status);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Quotation requests</h1>
      <p className="-mt-4 text-sm text-slate-600">From the corporate page and from holiday package pages.</p>
      <nav className="flex flex-wrap gap-4 text-sm">
        {TABS.map(([key, label]) => (
          <Link key={key} href={key === "open" ? "/admin/enquiries" : `/admin/enquiries?show=${key}`} aria-current={status === key ? "page" : undefined}
            className="text-sky-800 underline aria-[current]:font-semibold aria-[current]:no-underline">{label}</Link>
        ))}
      </nav>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Reference", "Organisation", "Contact", "Travel", "Travellers", "Files", "Status", "Received"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.reference} className="border-t border-slate-100">
                <td className="whitespace-nowrap px-4 py-2"><Link href={`/admin/enquiries/${r.reference}`} className="text-sky-800 underline">{r.reference}</Link></td>
                <td className="px-4 py-2">{r.kind === "package" ? <span className="rounded bg-orange-50 px-1.5 py-0.5 text-xs text-orange-800">Package</span> : r.organisationName}</td>
                <td className="px-4 py-2">{r.contactName}</td>
                <td className="px-4 py-2">{r.kind === "package" ? r.destination : `${labelOf(TRAVEL_TYPES, r.travelType ?? "")}, ${r.destination}`}</td>
                <td className="px-4 py-2">{r.travellers}</td>
                <td className="px-4 py-2">{r.files ?? 0}</td>
                <td className="px-4 py-2">{labelOf(ENQUIRY_STATUSES, r.status)}</td>
                <td className="whitespace-nowrap px-4 py-2">{dateTimeMY(r.createdAt)}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={8} className="px-4 py-6 text-center text-slate-500">No requests.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
