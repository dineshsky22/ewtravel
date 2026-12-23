import Link from "next/link";
import { requireStaff } from "@/lib/auth/current";
import { formatMoney } from "@/lib/money";
import { flightReport, reportRange } from "@/lib/reports";
import { todayMY } from "@/lib/search";

export default async function FlightReportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("reports.read");
  const { from, to } = reportRange(await searchParams, todayMY());
  const r = await flightReport(from, to);
  const t = r.totals;
  const tiles: [string, string][] = [
    ["Paid bookings", `${t.paid} of ${t.bookings}`], ["Sales", formatMoney(t.value)], ["Promotion discounts", formatMoney(t.discounts)],
    ["Ticketed", String(t.ticketed)], ["Paid, waiting for tickets", String(t.awaitingTickets)], ["Airline refused", String(t.failed)],
    ["Not paid yet", String(t.unpaid)], ["Cancelled", String(t.cancelled)],
  ];
  const Table = ({ title, rows }: { title: string; rows: typeof r.byAirline }) => (
    <section>
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["", "Bookings", "Travellers", "Sales"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.name} className="border-t border-slate-100">
                <td className="px-4 py-2">{g.name}</td><td className="px-4 py-2 tabular-nums">{g.bookings}</td>
                <td className="px-4 py-2 tabular-nums">{g.travellers}</td><td className="px-4 py-2 tabular-nums">{formatMoney(g.value)}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={4} className="px-4 py-4 text-center text-slate-500">Nothing in these dates.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </section>
  );
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Flight sales</h1>
      <form className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">From<input type="date" name="from" defaultValue={from} className="rounded-md border border-slate-300 bg-white px-3 py-2" /></label>
        <label className="flex flex-col gap-1">To<input type="date" name="to" defaultValue={to} className="rounded-md border border-slate-300 bg-white px-3 py-2" /></label>
        <button className="rounded-md border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50">Show</button>
        <Link href={`/admin/reports/flights/csv?${new URLSearchParams({ from, to })}`} className="px-1 py-2 text-sky-800 underline">Download CSV</Link>
      </form>
      <p className="text-sm text-slate-600">Bookings made from {from} to {to}, Malaysia time. Sales count paid bookings that are not cancelled.</p>
      {r.truncated ? <p className="text-sm text-amber-800">Too many bookings to show at once. Choose fewer days.</p> : null}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-white p-4"><dt className="text-sm text-slate-500">{label}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd></div>
        ))}
      </dl>
      <Table title="By airline" rows={r.byAirline} />
      <Table title="Top routes" rows={r.byRoute} />
      {r.byPromotion.length ? <Table title="By promotion code" rows={r.byPromotion} /> : null}
    </div>
  );
}
