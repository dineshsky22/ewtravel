import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { QuotationVersions } from "@/components/corporate/quotation-parts";
import { requireStaff } from "@/lib/auth/current";
import { dateTimeMY } from "@/lib/bookings/labels";
import { QUOTATION_STATUSES, labelOf } from "@/lib/corporate/labels";
import { getQuotation, linesToText } from "@/lib/corporate/quotations";
import { addDays, todayMY } from "@/lib/search";
import { addVersionAction, sendQuotationAction, staffAcceptAction, staffDeclineAction } from "../actions";
import { versionFields } from "../fields";

export default async function AdminQuotationPage({ params }: { params: Promise<{ number: string }> }) {
  const user = await requireStaff("corporate.manage");
  const q = await getQuotation((await params).number);
  if (!q) notFound();
  const latest = q.versions.at(-1)!;
  const open = q.status === "draft" || q.status === "sent";
  const hidden = { name: "number", label: "", kind: "hidden" as const, value: q.number };
  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <div>
        <Link href="/admin/quotations" className="text-sm text-sky-800 underline">Back to quotations</Link>
        <h1 className="mt-2 text-2xl font-semibold">Quotation <span data-number>{q.number}</span></h1>
        <p className="mt-1 text-sm text-slate-600">
          <span data-status={q.status}>{labelOf(QUOTATION_STATUSES, q.status)}</span> · {q.organisation ? `${q.organisation}, ` : ""}{q.contactName} ({q.contactEmail})
          {q.requestReference ? <> · from <Link href={`/admin/travel-requests/${q.requestReference}`} className="text-sky-800 underline">{q.requestReference}</Link></> : null}
          {q.enquiryReference ? <> · from <Link href={`/admin/enquiries/${q.enquiryReference}`} className="text-sky-800 underline">{q.enquiryReference}</Link></> : null}
        </p>
      </div>

      {q.status === "accepted" ? (
        <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-900">
          Version {q.acceptedVersion} accepted {dateTimeMY(q.acceptedAt)}{q.acceptedBy ? ` by ${q.acceptedBy}` : " (recorded by staff)"}.
          {q.bookingReference ? <> Booking <Link href={`/admin/bookings/${q.bookingReference}`} data-booking className="font-semibold underline">{q.bookingReference}</Link>.</> : null}
        </p>
      ) : null}

      <QuotationVersions q={q} versions={q.versions} pdfBase={`/documents/quotations/${q.number}`} />

      {open && q.status === "draft" ? (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Send version {latest.version}</h2>
          <p className="mb-2 text-sm text-slate-600">{q.organisation ? "The organisation sees it in their account and gets an email." : "The customer gets an email with the total. Download the PDF and attach it to your reply."}</p>
          <ActionForm action={sendQuotationAction} submit={`Send version ${latest.version}`} fields={[hidden]} />
        </section>
      ) : null}

      {q.status === "sent" && user.permissions.has("bookings.manage") ? (
        <section>
          <h2 className="mb-2 text-lg font-semibold">The customer accepted by email or letter</h2>
          <ActionForm action={staffAcceptAction} submit={`Accept version ${latest.version} and make the booking`} fields={[
            hidden, { name: "note", label: "How it was accepted", placeholder: "Email from the travel officer, 3 Jan" },
          ]} />
        </section>
      ) : null}

      {open ? (
        <>
          <section>
            <h2 className="mb-2 text-lg font-semibold">Change it: new version {latest.version + 1}</h2>
            <p className="mb-2 text-sm text-slate-600">Version {latest.version} stays as it is. The new version is a draft until you send it.</p>
            <ActionForm action={addVersionAction} submit="Save new version" fields={[
              hidden,
              ...versionFields({ title: latest.title, lines: linesToText(latest.lines), validUntil: latest.validUntil < todayMY() ? addDays(todayMY(), 14) : latest.validUntil, notes: latest.notes ?? "" }),
            ]} />
          </section>
          <section>
            <h2 className="mb-2 text-lg font-semibold">The customer declined</h2>
            <ActionForm plain action={staffDeclineAction} submit="Mark as declined" fields={[hidden, { name: "reason", label: "Reason (optional)" }]} />
          </section>
        </>
      ) : null}
    </div>
  );
}
