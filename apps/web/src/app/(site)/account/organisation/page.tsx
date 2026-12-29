import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth/current";
import { dateMY } from "@/lib/bookings/labels";
import { awaitingDecision, canRequest, listOrganisationRequests, membershipFor, requestStatusLabel, waitingStep } from "@/lib/corporate/accounts";
import { listGroups } from "@/lib/corporate/groups";
import { ORGANISATION_ROLES, QUOTATION_STATUSES, labelOf } from "@/lib/corporate/labels";
import { quotationsForOrganisation } from "@/lib/corporate/quotations";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "My organisation | EW Travel" };
const day = (d: string) => dateMY(new Date(`${d}T00:00:00+08:00`));
const card = "rounded-2xl border border-slate-200 bg-white shadow-sm";

export default async function OrganisationHome() {
  const user = await requireUser("/account/organisation");
  const m = await membershipFor(user.id);
  if (!m) {
    return (
      <main id="main" className="mx-auto w-full max-w-2xl px-6 py-12">
        <h1 className="text-2xl font-semibold">My organisation</h1>
        <p className="mt-3 text-slate-600">Your account is not part of an organisation. If your company or agency has an EW Travel corporate account, ask its travel coordinator to add you, or <Link href="/corporate" className="text-sky-800 underline">contact our corporate team</Link>.</p>
      </main>
    );
  }
  const [waiting, requests, quotes, groups] = await Promise.all([
    awaitingDecision(m, user.id), listOrganisationRequests(m.organisationId), quotationsForOrganisation(m.organisationId), listGroups(m.organisationId),
  ]);
  return (
    <main id="main" className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-sky-800">Corporate account</p>
          <h1 className="text-3xl font-semibold">{m.name}</h1>
          <p className="mt-1 text-slate-600">{user.fullName}{m.jobTitle ? `, ${m.jobTitle}` : ""} · {m.roles.map((r) => labelOf(ORGANISATION_ROLES, r)).join(", ")}</p>
        </div>
        {canRequest(m) ? <Link href="/account/organisation/requests/new" className="rounded-full bg-sky-900 px-6 py-2.5 font-semibold text-white shadow-md">New travel request</Link> : null}
      </div>

      {waiting.length ? (
        <section className={`${card} border-amber-300 p-5`} data-waiting>
          <h2 className="text-lg font-semibold">Waiting for your approval ({waiting.length})</h2>
          <ul className="mt-3 divide-y divide-slate-100">
            {waiting.map(({ request: r, requestedBy }) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span><Link href={`/account/organisation/requests/${r.reference}`} className="font-medium text-sky-800 underline">{r.reference}</Link> {r.purpose}, {r.destination} <span className="text-slate-500">from {requestedBy}</span></span>
                <span className="text-sm text-slate-600">Step {waitingStep(r)?.position}: {waitingStep(r)?.name}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Travel requests</h2>
        <div className={`overflow-x-auto ${card}`}>
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500"><tr>{["Reference", "Trip", "Departs", "Travellers", "By", "Status"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {requests.map(({ request: r, requestedBy }) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="whitespace-nowrap px-4 py-2.5"><Link href={`/account/organisation/requests/${r.reference}`} className="text-sky-800 underline">{r.reference}</Link></td>
                  <td className="px-4 py-2.5">{r.purpose}<span className="block text-slate-500">{r.destination}</span></td>
                  <td className="whitespace-nowrap px-4 py-2.5">{day(r.departOn)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{r.travellers}</td>
                  <td className="px-4 py-2.5">{requestedBy}</td>
                  <td className="px-4 py-2.5">{requestStatusLabel(r.status)}</td>
                </tr>
              ))}
              {requests.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No requests yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Quotations</h2>
        <ul className={`divide-y divide-slate-100 ${card}`}>
          {quotes.map(({ quotation: q, total, currency, title, validUntil }) => (
            <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span><Link href={`/account/organisation/quotations/${q.number}`} className="font-medium text-sky-800 underline">{q.number}</Link> {title}</span>
              <span className="tabular-nums">{formatMoney(total, currency)} · valid until {day(validUntil)} · {labelOf(QUOTATION_STATUSES, q.status === "draft" ? "sent" : q.status)}</span>
            </li>
          ))}
          {quotes.length === 0 ? <li className="px-4 py-5 text-sm text-slate-500">None yet. EW Travel sends one when a request is approved.</li> : null}
        </ul>
      </section>

      {groups.length ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Group trips</h2>
          <ul className={`divide-y divide-slate-100 ${card}`}>
            {groups.map(({ group: g, members }) => (
              <li key={g.id} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm">
                <span><Link href={`/account/organisation/groups/${g.reference}`} className="font-medium text-sky-800 underline">{g.name}</Link> {g.destination}</span>
                <span>{day(g.startsOn)} to {day(g.endsOn)} · {members} people</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
