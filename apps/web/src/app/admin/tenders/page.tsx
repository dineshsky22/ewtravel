import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth/current";
import { dateTimeMY } from "@/lib/bookings/labels";
import { organisationChoices } from "@/lib/corporate/accounts";
import { TENDER_KINDS, TENDER_STATUSES, labelOf } from "@/lib/corporate/labels";
import { listTenders, staffChoices } from "@/lib/corporate/tenders";
import { formatMoney } from "@/lib/money";
import { saveTenderAction } from "./actions";
import { tenderFields } from "./fields";

const TABS = [["open", "Open"], ["closed", "Decided"], ["all", "All"]] as const;

export default async function TendersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("corporate.manage");
  const show = (await searchParams).show;
  const status = show === "all" || show === "closed" ? show : "open";
  const [rows, orgs, staff] = await Promise.all([listTenders(status), organisationChoices(), staffChoices()]);
  const now = Date.now();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">RFQ and tenders</h1>
      <nav className="flex flex-wrap gap-4 text-sm">
        {TABS.map(([key, label]) => (
          <Link key={key} href={key === "open" ? "/admin/tenders" : `/admin/tenders?show=${key}`} aria-current={status === key ? "page" : undefined}
            className="text-sky-800 underline aria-[current]:font-semibold aria-[current]:no-underline">{label}</Link>
        ))}
      </nav>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Reference", "Title", "Issued by", "Closes", "Value", "Assigned to", "Status"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ tender: t, assignedTo }) => {
              const soon = (t.status === "preparing") && t.closesAt.getTime() - now < 3 * 24 * 3600 * 1000;
              return (
                <tr key={t.id} className="border-t border-slate-100">
                  <td className="whitespace-nowrap px-4 py-2"><Link href={`/admin/tenders/${t.reference}`} className="text-sky-800 underline">{t.reference}</Link><span className="block text-slate-500">{labelOf(TENDER_KINDS, t.kind).split(" (")[0]}</span></td>
                  <td className="px-4 py-2">{t.title}</td>
                  <td className="px-4 py-2">{t.issuer}</td>
                  <td className={`whitespace-nowrap px-4 py-2 ${soon ? "font-semibold text-red-700" : ""}`}>{dateTimeMY(t.closesAt)}{soon ? <span className="block text-xs">{t.closesAt.getTime() < now ? "Closed" : "Closes soon"}</span> : null}</td>
                  <td className="whitespace-nowrap px-4 py-2 tabular-nums">{t.estimatedValue !== null ? formatMoney(t.estimatedValue) : "—"}</td>
                  <td className="px-4 py-2">{assignedTo ?? "—"}</td>
                  <td className="px-4 py-2">{labelOf(TENDER_STATUSES, t.status)}</td>
                </tr>
              );
            })}
            {rows.length === 0 ? <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">None.</td></tr> : null}
          </tbody>
        </table>
      </div>
      <section className="max-w-3xl">
        <h2 className="mb-2 text-lg font-semibold">Add an RFQ or tender</h2>
        <ActionForm action={saveTenderAction} submit="Add" columns={2} fields={[
          ...tenderFields(null, orgs, staff),
          { name: "documents", label: "Documents (optional)", kind: "file", hint: "Up to 5 files: PDF, JPG, PNG, Word or Excel, 10 MB each.", wide: true },
        ]} />
      </section>
    </div>
  );
}
