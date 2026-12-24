import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/current";
import { getSosCountry, isStale, serviceLabel } from "@/lib/sos";
import { removeRow } from "../actions";
import { CountryForm } from "../forms";

function Status({ published, verifiedOn }: { published: boolean; verifiedOn: string | null }) {
  if (!published) return <span className="text-slate-500">Draft</span>;
  return <span>Published{isStale(verifiedOn) ? <strong className="ml-2 text-red-700">Check again</strong> : null}</span>;
}

function Remove({ code, id, kind }: { code: string; id: string; kind: "contact" | "embassy" }) {
  return (
    <form action={removeRow} className="inline">
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <button className="text-red-700 underline">Remove</button>
    </form>
  );
}

export default async function SosCountryPage({ params }: { params: Promise<{ code: string }> }) {
  await requireStaff("sos.manage");
  const { code } = await params;
  const c = await getSosCountry(code.toUpperCase());
  if (!c) notFound();
  const th = "px-4 py-2";
  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/sos" className="text-sm text-sky-800 underline">All countries</Link>
      <h1 className="text-2xl font-semibold">{c.name}</h1>
      <CountryForm code={c.code} initial={{ safetyInfo: c.safetyInfo, safetyInfoMs: c.safetyInfoMs, isPublished: c.isPublished }} />

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Emergency numbers</h2>
        <Link href={`/admin/sos/${c.code}/number`} className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white">Add number</Link>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Service", "Number", "Source", "Checked", "Status", ""].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody>
            {c.contacts.map((n) => (
              <tr key={n.id} className="border-t border-slate-100 align-top">
                <td className={th}><strong>{n.label}</strong><span className="block text-slate-500">{serviceLabel(n.service)}</span></td>
                <td className={`${th} tabular-nums`}>{n.number}</td>
                <td className={th}>{n.sourceUrl ? <a href={n.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sky-800 underline">{n.sourceName ?? n.sourceUrl}</a> : <span className="text-slate-500">None</span>}</td>
                <td className={th}>{n.verifiedOn ?? "-"}</td>
                <td className={th}><Status published={n.isPublished} verifiedOn={n.verifiedOn} /></td>
                <td className={`${th} whitespace-nowrap`}><Link href={`/admin/sos/${c.code}/number?id=${n.id}`} className="mr-3 text-sky-800 underline">Edit</Link><Remove code={c.code} id={n.id} kind="contact" /></td>
              </tr>
            ))}
            {c.contacts.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No numbers yet.</td></tr> : null}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Malaysian embassies and consulates</h2>
        <Link href={`/admin/sos/${c.code}/embassy`} className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white">Add embassy</Link>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Name", "Phone", "Source", "Checked", "Status", ""].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
          <tbody>
            {c.embassies.map((e) => (
              <tr key={e.id} className="border-t border-slate-100 align-top">
                <td className={th}><strong>{e.name}</strong><span className="block text-slate-500">{e.city}</span></td>
                <td className={`${th} tabular-nums`}>{e.phone ?? "-"}{e.emergencyPhone ? <span className="block text-slate-500">After hours {e.emergencyPhone}</span> : null}</td>
                <td className={th}>{e.sourceUrl ? <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sky-800 underline">{e.sourceName ?? e.sourceUrl}</a> : <span className="text-slate-500">None</span>}</td>
                <td className={th}>{e.verifiedOn ?? "-"}</td>
                <td className={th}><Status published={e.isPublished} verifiedOn={e.verifiedOn} /></td>
                <td className={`${th} whitespace-nowrap`}><Link href={`/admin/sos/${c.code}/embassy?id=${e.id}`} className="mr-3 text-sky-800 underline">Edit</Link><Remove code={c.code} id={e.id} kind="embassy" /></td>
              </tr>
            ))}
            {c.embassies.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No embassies yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
