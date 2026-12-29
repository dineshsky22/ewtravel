import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/current";
import { dateMY, dateTimeMY } from "@/lib/bookings/labels";
import { ENQUIRY_STATUSES, ORGANISATION_TYPES, TRAVEL_TYPES, labelOf } from "@/lib/corporate/labels";
import { getEnquiry } from "@/lib/corporate/service";
import { quotationsForEnquiry } from "@/lib/corporate/quotations";
import { EnquiryStatusForm } from "./form";

const day = (d: string | null) => (d ? dateMY(new Date(`${d}T00:00:00+08:00`)) : "—");
const size = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export default async function AdminEnquiryPage({ params }: { params: Promise<{ reference: string }> }) {
  const user = await requireStaff("enquiries.manage");
  const q = await getEnquiry((await params).reference);
  if (!q) notFound();
  const quotes = user.permissions.has("corporate.manage") ? await quotationsForEnquiry(q.id) : [];
  const rows: [string, React.ReactNode][] = [
    ...(q.kind === "package"
      ? [["Package", q.productSlug ? <a href={`/products/${q.productSlug}`} className="text-sky-800 underline">{q.destination}</a> : q.destination] as [string, React.ReactNode]]
      : [["Organisation", `${q.organisationName} (${labelOf(ORGANISATION_TYPES, q.organisationType ?? "")})`] as [string, React.ReactNode]]),
    ["Contact", <>{q.contactName}{q.jobTitle ? `, ${q.jobTitle}` : ""}<br /><a href={`mailto:${q.email}`} className="text-sky-800 underline">{q.email}</a>, <a href={`tel:${q.phone.replace(/[ -]/g, "")}`} className="text-sky-800 underline">{q.phone}</a></>],
    ...(q.kind === "corporate" ? [["Travel", labelOf(TRAVEL_TYPES, q.travelType ?? "")], ["Destination", q.destination]] as [string, React.ReactNode][] : []),
    ["Dates", q.departOn || q.returnOn ? `${day(q.departOn)} to ${day(q.returnOn)}` : "Not given"],
    ["Travellers", q.travellers],
    ["Language", q.locale === "ms" ? "Bahasa Malaysia" : "English"],
    ["Received", dateTimeMY(q.createdAt)],
    ["Handled by", q.handledBy ? `${q.handledBy}, ${dateTimeMY(q.updatedAt)}` : "—"],
  ];
  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <div>
        <Link href="/admin/enquiries" className="text-sm text-sky-800 underline">Back to quotation requests</Link>
        <h1 className="mt-2 text-2xl font-semibold">Quotation request <span data-reference>{q.reference}</span></h1>
        <p className="mt-1 text-sm text-slate-600">{labelOf(ENQUIRY_STATUSES, q.status)}</p>
      </div>
      <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        {rows.map(([k, v]) => [<dt key={`${k}t`} className="text-slate-500">{k}</dt>, <dd key={`${k}d`}>{v}</dd>])}
      </dl>
      <section aria-labelledby="details">
        <h2 id="details" className="text-lg font-semibold">About the trip</h2>
        <p className="mt-2 whitespace-pre-line rounded-lg border border-slate-200 bg-white p-4 text-sm">{q.details}</p>
      </section>
      <section aria-labelledby="docs">
        <h2 id="docs" className="text-lg font-semibold">Documents</h2>
        {q.documents.length ? (
          <ul data-documents className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
            {q.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-4 px-4 py-2">
                <a href={`/admin/enquiries/files/${d.id}`} className="break-all text-sky-800 underline">{d.originalName}</a>
                <span className="shrink-0 text-slate-500">{size(d.sizeBytes)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-slate-600">No documents were attached.</p>}
      </section>
      {user.permissions.has("corporate.manage") ? (
        <section aria-labelledby="quotes">
          <h2 id="quotes" className="text-lg font-semibold">Quotations</h2>
          <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
            {quotes.map((x) => <li key={x.number} className="px-4 py-2"><Link href={`/admin/quotations/${x.number}`} className="text-sky-800 underline">{x.number}</Link> version {x.latestVersion}, {x.status}</li>)}
            {quotes.length === 0 ? <li className="px-4 py-3 text-slate-500">None yet.</li> : null}
          </ul>
          {q.status !== "closed" ? <Link href={`/admin/quotations/new?enquiry=${q.reference}`} className="mt-3 inline-block rounded-full bg-sky-900 px-5 py-2 text-sm font-semibold text-white">Make a quotation</Link> : null}
        </section>
      ) : null}
      <section aria-labelledby="handle">
        <h2 id="handle" className="mb-2 text-lg font-semibold">Follow-up</h2>
        <EnquiryStatusForm reference={q.reference} status={q.status} staffNote={q.staffNote ?? ""} />
      </section>
    </div>
  );
}
