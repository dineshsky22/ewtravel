import Link from "next/link";
import { PaymentStateBadge } from "@/components/booking-parts";
import { requireStaff } from "@/lib/auth/current";
import { dateTimeMY, PAYMENT_METHOD, PAYMENT_PURPOSE, PAYMENT_STATE } from "@/lib/bookings/labels";
import { formatMoney } from "@/lib/money";
import { listPayments } from "@/lib/payments/service";
import { demoPayments, getStripe } from "@/lib/payments/stripe";
import { text } from "@/lib/validate";

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("payments.read");
  const params = await searchParams;
  const state = text(params.state);
  const page = Math.min(10_000, Math.max(1, Number.parseInt(text(params.page), 10) || 1));
  const { rows, hasMore } = await listPayments({ state, page, pageSize: 50 });
  const link = (p: number) => `/admin/payments?${new URLSearchParams({ state, page: String(p) })}`;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Payments</h1>
      {getStripe() ? null : <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{demoPayments() ? "Demo payments are on: customers pay on a test page and no money moves." : "Stripe is not set up on this server, so customers cannot pay online."}</p>}
      <form className="flex flex-wrap gap-2">
        <select name="state" defaultValue={state} aria-label="State" className="rounded-md border border-slate-300 bg-white px-3 py-2">
          <option value="">Any state</option>
          {Object.entries(PAYMENT_STATE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50">Show</button>
      </form>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr>{["Started", "Booking", "Customer", "For", "Amount", "Refunded", "Method", "State"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-t border-slate-100">
                <td className="whitespace-nowrap px-4 py-2">{dateTimeMY(p.createdAt)}</td>
                <td className="px-4 py-2"><Link href={`/admin/bookings/${p.reference}`} className="whitespace-nowrap text-sky-800 underline">{p.reference}</Link></td>
                <td className="px-4 py-2">{p.contactName}</td>
                <td className="px-4 py-2">{PAYMENT_PURPOSE[p.purpose]}</td>
                <td className="whitespace-nowrap px-4 py-2 tabular-nums">{formatMoney(p.amount, p.currency)}</td>
                <td className="whitespace-nowrap px-4 py-2 tabular-nums">{p.refunded ? formatMoney(p.refunded, p.currency) : ""}</td>
                <td className="px-4 py-2">{p.method ? PAYMENT_METHOD[p.method] ?? p.method : ""}</td>
                <td className="px-4 py-2"><PaymentStateBadge state={p.state} /></td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={8} className="px-4 py-6 text-center text-slate-500">No payments found.</td></tr> : null}
          </tbody>
        </table>
      </div>
      {page > 1 || hasMore ? (
        <div className="flex gap-4 text-sm">
          {page > 1 ? <Link href={link(page - 1)} className="text-sky-800 underline">Previous</Link> : null}
          <span>Page {page}</span>
          {hasMore ? <Link href={link(page + 1)} className="text-sky-800 underline">Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}
