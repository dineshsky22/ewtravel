import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth/current";
import { dateTimeMY } from "@/lib/bookings/labels";
import { organisationChoices } from "@/lib/corporate/accounts";
import { TENDER_KINDS, TENDER_STATUSES, labelOf } from "@/lib/corporate/labels";
import { getTender, staffChoices } from "@/lib/corporate/tenders";
import { formatMoney } from "@/lib/money";
import { saveTenderAction, tenderDocumentsAction, tenderStatusAction } from "../actions";
import { tenderFields } from "../fields";

const size = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export default async function TenderPage({ params }: { params: Promise<{ reference: string }> }) {
  await requireStaff("corporate.manage");
  const t = await getTender((await params).reference);
  if (!t) notFound();
  const [orgs, staff] = await Promise.all([organisationChoices(), staffChoices()]);
  const rows: [string, React.ReactNode][] = [
    ["Kind", labelOf(TENDER_KINDS, t.kind)],
    ["Issued by", `${t.issuer}${t.issuerReference ? `, ref. ${t.issuerReference}` : ""}`],
    ["Organisation", t.organisation ?? "—"],
    ["Closes", dateTimeMY(t.closesAt)],
    ["Estimated value", t.estimatedValue !== null ? formatMoney(t.estimatedValue) : "—"],
    ["Assigned to", t.assignedTo ?? "Nobody yet"],
    ["Status", <span key="s" data-status={t.status}>{labelOf(TENDER_STATUSES, t.status)}</span>],
    ["Submitted", t.submittedAt ? dateTimeMY(t.submittedAt) : "—"],
    ["Result", t.result ? <span key="r" className="whitespace-pre-line">{t.result}{t.decidedAt ? ` (${dateTimeMY(t.decidedAt)})` : ""}</span> : "—"],
    ["Added", dateTimeMY(t.createdAt)],
  ];
  const hidden = { name: "reference", label: "", kind: "hidden" as const, value: t.reference };
  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <div>
        <Link href="/admin/tenders" className="text-sm text-sky-800 underline">Back to RFQ and tenders</Link>
        <h1 className="mt-2 text-2xl font-semibold"><span data-reference>{t.reference}</span>: {t.title}</h1>
      </div>
      <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        {rows.map(([k, v]) => [<dt key={`${k}t`} className="text-slate-500">{k}</dt>, <dd key={`${k}d`}>{v}</dd>])}
      </dl>
      <section>
        <h2 className="mb-2 text-lg font-semibold">Status and result</h2>
        <ActionForm action={tenderStatusAction} submit="Save status" fields={[
          hidden,
          { name: "status", label: "Status", kind: "select", options: TENDER_STATUSES, value: t.status },
          { name: "result", label: "Result", kind: "textarea", rows: 3, value: t.result ?? "", hint: "Needed for won or lost: the award, the winning price, or the reason." },
        ]} />
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold">Documents</h2>
        {t.documents.length ? (
          <ul data-documents className="mb-3 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
            {t.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-4 px-4 py-2">
                <a href={`/admin/tenders/files/${d.id}`} className="break-all text-sky-800 underline">{d.originalName}</a>
                <span className="shrink-0 text-slate-500">{size(d.sizeBytes)}, {dateTimeMY(d.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mb-3 text-sm text-slate-600">No documents yet.</p>}
        <ActionForm plain action={tenderDocumentsAction} submit="Upload" fields={[hidden, { name: "documents", label: "Add documents", kind: "file", hint: "PDF, JPG, PNG, Word or Excel, 10 MB each." }]} />
      </section>
      <section className="max-w-3xl">
        <h2 className="mb-2 text-lg font-semibold">Details</h2>
        <ActionForm action={saveTenderAction} submit="Save details" columns={2} fields={tenderFields(t, orgs, staff)} />
      </section>
    </div>
  );
}
