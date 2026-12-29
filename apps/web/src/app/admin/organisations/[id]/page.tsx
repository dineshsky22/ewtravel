import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, type FieldSpec } from "@/components/action-form";
import { requireStaff } from "@/lib/auth/current";
import { dateTimeMY } from "@/lib/bookings/labels";
import { getOrganisation, listOrganisationRequests, MAX_STEPS, requestStatusLabel } from "@/lib/corporate/accounts";
import { listGroups } from "@/lib/corporate/groups";
import { ORGANISATION_ROLES, STEP_ROLES } from "@/lib/corporate/labels";
import { addMemberAction, memberRolesAction, removeMemberAction, saveOrganisationAction, saveStepsAction } from "../actions";
import { organisationFields } from "../fields";

export default async function OrganisationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("corporate.manage");
  const o = await getOrganisation((await params).id);
  if (!o) notFound();
  const [requests, groups] = await Promise.all([listOrganisationRequests(o.id), listGroups(o.id)]);
  const stepFields: FieldSpec[] = [{ name: "organisationId", label: "", kind: "hidden", value: o.id }];
  for (let i = 1; i <= MAX_STEPS; i++) {
    const s = o.steps[i - 1];
    stepFields.push(
      { name: `step${i}Name`, label: `Step ${i}`, value: s?.name ?? "", placeholder: i === 1 ? "Head of department" : "Leave empty if not needed" },
      { name: `step${i}Role`, label: `Step ${i} is decided by`, kind: "select", options: STEP_ROLES, value: s?.role ?? "approver" },
    );
  }
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <div>
        <Link href="/admin/organisations" className="text-sm text-sky-800 underline">Back to organisations</Link>
        <h1 className="mt-2 text-2xl font-semibold">{o.name}</h1>
        <p className="mt-1 text-sm text-slate-600">{o.isActive ? "Active" : "Stopped"}, added {dateTimeMY(o.createdAt)}</p>
      </div>

      <section>
        <h2 className="mb-2 text-lg font-semibold">People and roles</h2>
        <p className="mb-3 text-sm text-slate-600">Requesting officers send travel requests. Approving and finance officers decide the approval steps. An organisation admin can send requests and accept quotations.</p>
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-600"><tr>{["Name", "Roles", ""].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
            <tbody>
              {o.members.map((m) => (
                <tr key={m.userId} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-3">
                    <strong>{m.fullName}</strong>{m.jobTitle ? <span className="text-slate-500">, {m.jobTitle}</span> : null}
                    <span className="block text-slate-500">{m.email}</span>
                    {m.hasPassword ? null : <span className="mt-1 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-800">Has not set a password yet</span>}
                  </td>
                  <td className="px-4 py-3">
                    <ActionForm bare plain action={memberRolesAction} submit="Save roles" fields={[
                      { name: "organisationId", label: "", kind: "hidden", value: o.id },
                      { name: "userId", label: "", kind: "hidden", value: m.userId },
                      { name: "roles", label: "Roles", kind: "checkboxes", options: ORGANISATION_ROLES, value: m.roles.join(",") },
                    ]} />
                  </td>
                  <td className="px-4 py-3">
                    <ActionForm bare plain action={removeMemberAction} submit="Remove" fields={[
                      { name: "organisationId", label: "", kind: "hidden", value: o.id },
                      { name: "userId", label: "", kind: "hidden", value: m.userId },
                    ]} />
                  </td>
                </tr>
              ))}
              {o.members.length === 0 ? <tr><td colSpan={3} className="px-4 py-6 text-center text-slate-500">Nobody yet. Add the officers below.</td></tr> : null}
            </tbody>
          </table>
        </div>
        <h3 className="mb-2 mt-6 font-semibold">Add a person</h3>
        <ActionForm action={addMemberAction} submit="Add person" columns={2} fields={[
          { name: "organisationId", label: "", kind: "hidden", value: o.id },
          { name: "fullName", label: "Full name" },
          { name: "email", label: "Work email", kind: "email", hint: "Someone without an EW Travel account gets one, with an email to set a password." },
          { name: "jobTitle", label: "Job title (optional)" },
          { name: "roles", label: "Roles", kind: "checkboxes", options: ORGANISATION_ROLES, value: "requester" },
        ]} />
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Approval steps</h2>
        <p className="mb-3 text-sm text-slate-600">The organisation&apos;s own procedure, in order. Each request waits for every step. Leave all empty for no approval. Requests already sent keep the steps they were sent with.</p>
        <ActionForm action={saveStepsAction} submit="Save steps" columns={2} fields={stepFields} />
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Travel requests</h2>
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
          {requests.map(({ request: r, requestedBy }) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
              <span><Link href={`/admin/travel-requests/${r.reference}`} className="text-sky-800 underline">{r.reference}</Link> {r.purpose}, {r.destination} <span className="text-slate-500">by {requestedBy}</span></span>
              <span className="text-slate-600">{requestStatusLabel(r.status)}</span>
            </li>
          ))}
          {requests.length === 0 ? <li className="px-4 py-4 text-slate-500">None yet.</li> : null}
        </ul>
      </section>

      {groups.length ? (
        <section>
          <h2 className="mb-2 text-lg font-semibold">Group trips</h2>
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
            {groups.map(({ group: g, members }) => (
              <li key={g.id} className="px-4 py-2"><Link href={`/admin/groups/${g.reference}`} className="text-sky-800 underline">{g.reference}</Link> {g.name} <span className="text-slate-500">({members} people)</span></li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="max-w-3xl">
        <h2 className="mb-2 text-lg font-semibold">Details</h2>
        <ActionForm action={saveOrganisationAction} fields={organisationFields(o)} submit="Save details" columns={2} />
      </section>
    </div>
  );
}
