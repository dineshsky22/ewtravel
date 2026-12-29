import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth/current";
import { listOrganisations } from "@/lib/corporate/accounts";
import { ORGANISATION_TYPES, labelOf } from "@/lib/corporate/labels";
import { saveOrganisationAction } from "./actions";
import { organisationFields } from "./fields";

export default async function OrganisationsPage() {
  await requireStaff("corporate.manage");
  const rows = await listOrganisations();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Organisations</h1>
      <p className="-mt-4 text-sm text-slate-600">Companies, government bodies and institutions with their own accounts. Their officers send travel requests, approve them and accept quotations at /account/organisation.</p>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Name", "Type", "People", "Travel requests", "Status"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ organisation: o, members, requests }) => (
              <tr key={o.id} className="border-t border-slate-100">
                <td className="px-4 py-2"><Link href={`/admin/organisations/${o.id}`} className="text-sky-800 underline">{o.name}</Link></td>
                <td className="px-4 py-2">{labelOf(ORGANISATION_TYPES, o.type)}</td>
                <td className="px-4 py-2 tabular-nums">{members ?? 0}</td>
                <td className="px-4 py-2 tabular-nums">{requests ?? 0}</td>
                <td className="px-4 py-2">{o.isActive ? "Active" : "Stopped"}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No organisations yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <section className="max-w-3xl">
        <h2 className="mb-2 text-lg font-semibold">Add an organisation</h2>
        <ActionForm action={saveOrganisationAction} fields={organisationFields(null)} submit="Add organisation" columns={2} />
      </section>
    </div>
  );
}
