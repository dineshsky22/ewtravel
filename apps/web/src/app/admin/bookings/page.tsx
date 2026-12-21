import Link from "next/link";
import { BookingBadge, PaymentBadge } from "@/components/booking-parts";
import { requireStaff } from "@/lib/auth/current";
import { BOOKING_STATUS, dateMY } from "@/lib/bookings/labels";
import { listAllBookings } from "@/lib/bookings/service";
import { formatMoney } from "@/lib/money";
import { text } from "@/lib/validate";
import { findBooking } from "./actions";

export default async function BookingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireStaff("bookings.read");
  const params = await searchParams;
  const q = text(params.q).slice(0, 100);
  const status = text(params.status);
  const page = Math.min(10_000, Math.max(1, Number.parseInt(text(params.page), 10) || 1));
  const { rows, hasMore } = await listAllBookings({ q, status, page, pageSize: 50 });
  const link = (p: number) => `/admin/bookings?${new URLSearchParams({ q, status, page: String(p) })}`;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Bookings</h1>
        {actor.permissions.has("bookings.manage") ? <Link href="/admin/bookings/new" className="rounded-md bg-sky-800 px-3 py-2 text-sm font-medium text-white hover:bg-sky-900">New booking</Link> : null}
      </div>
      <form action={findBooking} className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Reference, name or email" aria-label="Search" className="w-72 rounded-md border border-slate-300 bg-white px-3 py-2" />
        <select name="status" defaultValue={status} aria-label="Status" className="rounded-md border border-slate-300 bg-white px-3 py-2">
          <option value="">Any status</option>
          {Object.entries(BOOKING_STATUS).filter(([k]) => k !== "draft").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50">Search</button>
      </form>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr>{["Reference", "Customer", "Booked", "Travel date", "Total", "Booking", "Payment", "Made by"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id} className="border-t border-slate-100">
                <td className="px-4 py-2"><Link href={`/admin/bookings/${b.reference}`} className="whitespace-nowrap text-sky-800 underline">{b.reference}</Link></td>
                <td className="px-4 py-2">{b.contactName}</td>
                <td className="px-4 py-2">{b.title}</td>
                <td className="whitespace-nowrap px-4 py-2">{dateMY(b.startsAt)}</td>
                <td className="whitespace-nowrap px-4 py-2 tabular-nums">{formatMoney(b.totalAmount, b.currency)}</td>
                <td className="px-4 py-2"><BookingBadge status={b.status} /></td>
                <td className="px-4 py-2"><PaymentBadge status={b.paymentStatus} /></td>
                <td className="px-4 py-2">{b.source === "staff" ? "Staff" : "Customer"}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={8} className="px-4 py-6 text-center text-slate-500">No bookings found.</td></tr> : null}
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
