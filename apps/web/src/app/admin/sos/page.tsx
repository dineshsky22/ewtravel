import Link from "next/link";
import { requireStaff } from "@/lib/auth/current";
import { COUNTRIES } from "@/lib/countries";
import { getSupport, isStale, listSosCountries } from "@/lib/sos";
import { AddCountryForm, SupportForm } from "./forms";

export default async function SosAdminPage() {
  await requireStaff("sos.manage");
  const [rows, support] = await Promise.all([listSosCountries(), getSupport()]);
  const have = new Set(rows.map((r) => r.code));
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">SOS numbers</h1>
      <p className="text-sm text-slate-600">
        Emergency numbers and Malaysian embassies by country. A number is shown to the public only after it is published with its
        official source and the day it was checked. Numbers checked more than a year ago are marked for checking again.
      </p>
      <SupportForm initial={support} />
      <AddCountryForm countries={COUNTRIES.filter(([c]) => !have.has(c))} />
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr>{["Country", "On the SOS page", "Numbers", "Embassies", "Oldest check"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.code} className="border-t border-slate-100">
                <td className="px-4 py-2"><Link href={`/admin/sos/${r.code}`} className="font-medium text-sky-800 underline">{r.name}</Link></td>
                <td className="px-4 py-2">{r.isPublished ? (r.published ? "Shown" : "Hidden until a number is published") : "Hidden"}</td>
                <td className="px-4 py-2 tabular-nums">{r.published} published of {r.contacts}</td>
                <td className="px-4 py-2 tabular-nums">{r.embassies}</td>
                <td className="px-4 py-2">{r.oldest ?? "-"}{isStale(r.oldest) ? <strong className="ml-2 text-red-700">Check again</strong> : null}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No countries yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
