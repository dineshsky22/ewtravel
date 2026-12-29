import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { decideTravelRequest, withdrawTravelRequest } from "@/app/actions/organisation";
import { ActionForm } from "@/components/action-form";
import { FormMessage } from "@/components/form";
import { RequestSummary, Timeline } from "@/components/corporate/request-parts";
import { requireUser } from "@/lib/auth/current";
import { canDecide, getTravelRequest, membershipFor, timeline, waitingStep } from "@/lib/corporate/accounts";

export const metadata: Metadata = { title: "Travel request | EW Travel" };

export default async function MemberRequestPage({ params, searchParams }: { params: Promise<{ reference: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { reference } = await params;
  const user = await requireUser(`/account/organisation/requests/${reference}`);
  const [m, r] = await Promise.all([membershipFor(user.id), getTravelRequest(reference)]);
  if (!m || !r || r.organisationId !== m.organisationId) notFound();
  const { sent, done } = await searchParams;
  const DONE: Record<string, string> = { approved: "Approved. It moves to the next step.", rejected: "Not approved. The officer was told why.", withdrawn: "Withdrawn." };
  const step = waitingStep(r);
  const mine = r.requestedById === user.id;
  const hidden = { name: "reference", label: "", kind: "hidden" as const, value: r.reference };
  const sentQuotes = r.quotations.filter((q) => q.versions.some((v) => v.sentAt));
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-12">
      <div>
        <Link href="/account/organisation" className="text-sm text-sky-800 underline">Back to {m.name}</Link>
        <h1 className="mt-2 text-2xl font-semibold">Travel request <span data-reference>{r.reference}</span></h1>
        <p className="mt-1 text-slate-600">Sent by {r.requestedBy}</p>
      </div>
      {sent ? <FormMessage success={step ? `Sent. It is waiting for step 1: ${step.name}.` : "Sent and approved. EW Travel will send you a quotation."} /> : null}
      {typeof done === "string" && DONE[done] ? <FormMessage success={DONE[done]} /> : null}
      <RequestSummary r={r} />

      {canDecide(m, r, user.id) && step ? (
        <section className="rounded-2xl border border-amber-300 bg-amber-50/40 p-5">
          <h2 className="text-lg font-semibold">Your decision: step {step.position}, {step.name}</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <ActionForm bare action={decideTravelRequest} submit="Approve" fields={[hidden, { name: "decision", label: "", kind: "hidden", value: "approved" }, { name: "comment", label: "Comment (optional)" }]} />
            <ActionForm bare plain action={decideTravelRequest} submit="Do not approve" fields={[hidden, { name: "decision", label: "", kind: "hidden", value: "rejected" }, { name: "reason", label: "Reason (needed)" }]} />
          </div>
        </section>
      ) : null}

      {sentQuotes.length ? (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Quotations</h2>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white text-sm">
            {sentQuotes.map((q) => <li key={q.id} className="px-4 py-3"><Link href={`/account/organisation/quotations/${q.number}`} className="font-medium text-sky-800 underline">{q.number}</Link> {q.status === "accepted" ? "accepted" : q.status === "declined" ? "declined" : "open, see and accept it"}</li>)}
          </ul>
        </section>
      ) : null}

      <Timeline events={timeline(r)} />

      {mine && ["pending_approval", "approved", "quoted"].includes(r.status) ? (
        <section>
          <h2 className="mb-2 text-lg font-semibold">No longer needed?</h2>
          <ActionForm plain action={withdrawTravelRequest} submit="Withdraw this request" fields={[hidden]} />
        </section>
      ) : null}
    </main>
  );
}
