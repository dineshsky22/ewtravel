import Link from "next/link";
import { requireStaff } from "@/lib/auth/current";
import { dateMY, dateTimeMY } from "@/lib/bookings/labels";
import { listTravelRequests, requestStatusLabel, waitingStep } from "@/lib/corporate/accounts";
import { TRAVEL_REQUEST_STATUSES, isOneOf } from "@/lib/corporate/labels";

const TABS = [["open", "Ready for a quotation"], ["pending_approval", "Waiting for approval"], ["booked", "Booked"], ["all", "All"]] as const;
const day = (d: string) => dateMY(new Date(`${d}T00:00:00+08:00`));

export default async function TravelRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("corporate.manage");
  const show = (await searchParams).show;
  const status = show === "all" || isOneOf(TRAVEL_REQUEST_STATUSES, show) ? show : "open";
  const rows = await listTravelRequests(status);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Travel requests</h1>
      <p className="-mt-4 text-sm text-slate-600">Sent by organisation officers and approved by their own approvers. Approved requests are ready for a quotation.</p>
      <nav className="flex flex-wrap gap-4 text-sm">
        {TABS.map(([key, label]) => (
          <Link key={key} href={key === "open" ? "/admin/travel-requests" : `/admin/travel-requests?show=${key}`} aria-current={status === key ? "page" : undefined}
            className="text-sky-800 underline aria-[current]:font-semibold aria-[current]:no-underline">{label}</Link>
        ))}
      </nav>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Reference", "Organisation", "Trip", "Departs", "Travellers", "Status", "Sent"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ request: r, organisation, requestedBy }) => {
              const step = waitingStep(r);
              return (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="whitespace-nowrap px-4 py-2"><Link href={`/admin/travel-requests/${r.reference}`} className="text-sky-800 underline">{r.reference}</Link></td>
                  <td className="px-4 py-2">{organisation}<span className="block text-slate-500">{requestedBy}</span></td>
                  <td className="px-4 py-2">{r.purpose}<span className="block text-slate-500">{r.destination}</span></td>
                  <td className="whitespace-nowrap px-4 py-2">{day(r.departOn)}</td>
                  <td className="px-4 py-2 tabular-nums">{r.travellers}</td>
                  <td className="px-4 py-2">{requestStatusLabel(r.status)}{step ? <span className="block text-slate-500">Step {step.position}: {step.name}</span> : null}</td>
                  <td className="whitespace-nowrap px-4 py-2">{dateTimeMY(r.submittedAt)}</td>
                </tr>
              );
            })}
            {rows.length === 0 ? <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">No requests.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
