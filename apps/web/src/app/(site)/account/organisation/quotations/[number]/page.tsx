import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { acceptQuotationOnline, declineQuotationOnline } from "@/app/actions/organisation";
import { ActionForm } from "@/components/action-form";
import { FormMessage } from "@/components/form";
import { QuotationVersions } from "@/components/corporate/quotation-parts";
import { requireUser } from "@/lib/auth/current";
import { dateTimeMY } from "@/lib/bookings/labels";
import { membershipFor } from "@/lib/corporate/accounts";
import { getQuotation, sentVersions } from "@/lib/corporate/quotations";
import { formatMoney } from "@/lib/money";
import { todayMY } from "@/lib/search";

export const metadata: Metadata = { title: "Quotation | EW Travel" };

export default async function MemberQuotationPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { number } = await params;
  const declined = (await searchParams).done === "declined";
  const user = await requireUser(`/account/organisation/quotations/${number}`);
  const [m, q] = await Promise.all([membershipFor(user.id), getQuotation(number)]);
  if (!m || !q || q.organisationId !== m.organisationId) notFound();
  const versions = sentVersions(q);
  if (!versions.length) notFound();
  const latest = versions.at(-1)!;
  const canAccept = q.status === "sent" && latest.version === q.latestVersion && latest.validUntil >= todayMY() && m.roles.some((r) => r !== "finance");
  const hidden = { name: "number", label: "", kind: "hidden" as const, value: q.number };
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-12">
      <div>
        <Link href={q.requestReference ? `/account/organisation/requests/${q.requestReference}` : "/account/organisation"} className="text-sm text-sky-800 underline">Back</Link>
        <h1 className="mt-2 text-2xl font-semibold">Quotation <span data-number>{q.number}</span></h1>
        <p className="mt-1 text-slate-600">For {m.name}{q.projectReference ? `, project ${q.projectReference}` : ""}</p>
      </div>
      {declined ? <FormMessage success="Declined. EW Travel can send a new quotation." /> : null}
      {q.status === "accepted" ? (
        <p className="rounded-xl bg-emerald-50 p-4 text-emerald-900">Version {q.acceptedVersion} was accepted {dateTimeMY(q.acceptedAt)}{q.acceptedBy ? ` by ${q.acceptedBy}` : ""}. Booking {q.bookingReference}.</p>
      ) : null}
      {q.status === "draft" ? <p className="rounded-xl bg-sky-50 p-4 text-sky-900">EW Travel is preparing a new version. You can accept it once it is sent.</p> : null}
      {canAccept ? (
        <section className="rounded-2xl border border-sky-300 bg-sky-50/40 p-5">
          <h2 className="text-lg font-semibold">Accept version {latest.version}: {formatMoney(latest.totalAmount, latest.currency)}</h2>
          <p className="mt-1 text-sm text-slate-600">EW Travel makes the booking and confirms each service with the suppliers.</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <ActionForm bare action={acceptQuotationOnline} submit="Accept and book" pendingText="Booking…" fields={[hidden, { name: "confirm", label: `I accept version ${latest.version} for ${m.name}`, kind: "checkbox" }]} />
            <ActionForm bare plain action={declineQuotationOnline} submit="Decline" fields={[hidden, { name: "reason", label: "Reason (optional)" }]} />
          </div>
        </section>
      ) : null}
      <QuotationVersions q={q} versions={versions} pdfBase={`/documents/quotations/${q.number}`} />
    </main>
  );
}
