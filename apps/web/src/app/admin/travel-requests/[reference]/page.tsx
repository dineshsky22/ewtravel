import Link from "next/link";
import { notFound } from "next/navigation";
import { RequestSummary, Timeline } from "@/components/corporate/request-parts";
import { requireStaff } from "@/lib/auth/current";
import { getTravelRequest, timeline } from "@/lib/corporate/accounts";
import { QUOTATION_STATUSES, labelOf } from "@/lib/corporate/labels";
import { formatMoney } from "@/lib/money";

export default async function AdminTravelRequestPage({ params }: { params: Promise<{ reference: string }> }) {
  await requireStaff("corporate.manage");
  const r = await getTravelRequest((await params).reference);
  if (!r) notFound();
  const canQuote = (r.status === "approved" || r.status === "quoted") && !r.quotations.some((q) => q.status === "draft" || q.status === "sent");
  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <div>
        <Link href="/admin/travel-requests" className="text-sm text-sky-800 underline">Back to travel requests</Link>
        <h1 className="mt-2 text-2xl font-semibold">Travel request <span data-reference>{r.reference}</span></h1>
        <p className="mt-1 text-sm text-slate-600">{r.organisation}, sent by {r.requestedBy} ({r.requesterEmail})</p>
      </div>
      <RequestSummary r={r} />
      <section>
        <h2 className="mb-2 text-lg font-semibold">Quotations</h2>
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
          {r.quotations.map((q) => {
            const latest = q.versions.at(-1);
            return (
              <li key={q.id} className="flex flex-wrap justify-between gap-2 px-4 py-2">
                <span><Link href={`/admin/quotations/${q.number}`} className="text-sky-800 underline">{q.number}</Link> {latest?.title} <span className="text-slate-500">v{q.latestVersion}</span></span>
                <span>{latest ? formatMoney(latest.totalAmount, latest.currency) : ""} · {labelOf(QUOTATION_STATUSES, q.status)}</span>
              </li>
            );
          })}
          {r.quotations.length === 0 ? <li className="px-4 py-4 text-slate-500">None yet.</li> : null}
        </ul>
        {canQuote ? <Link href={`/admin/quotations/new?request=${r.reference}`} className="mt-3 inline-block rounded-full bg-sky-900 px-5 py-2 text-sm font-semibold text-white">Make a quotation</Link> : null}
        {r.status === "pending_approval" ? <p className="mt-3 text-sm text-slate-600">A quotation can be made once the organisation has approved every step.</p> : null}
      </section>
      <Timeline events={timeline(r)} />
    </div>
  );
}
