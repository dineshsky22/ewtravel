import type { Metadata } from "next";
import Link from "next/link";
import { BookingBadge, PaymentBadge } from "@/components/booking-parts";
import { requireUser } from "@/lib/auth/current";
import { dateMY } from "@/lib/bookings/labels";
import { listCustomerBookings } from "@/lib/bookings/service";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = { title: "My bookings | EW Travel" };

export default async function MyBookingsPage() {
  const user = await requireUser("/account/bookings");
  const rows = await listCustomerBookings(user.id);
  return (
    <main id="main" className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-semibold">My bookings</h1>
      {user.emailVerifiedAt ? null : (
        <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Confirm your email on <Link href="/account" className="underline">your account page</Link> to also see bookings our staff made for you.
        </p>
      )}
      {rows.length ? (
        <ul className="mt-6 flex flex-col gap-3">
          {rows.map((b) => (
            <li key={b.id}>
              <Link href={`/account/bookings/${b.reference}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 hover:border-sky-700 hover:shadow-md">
                <span>
                  <span className="block font-semibold">{b.title}</span>
                  <span className="text-sm text-slate-600">{b.reference} · {dateMY(b.startsAt)}</span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <BookingBadge status={b.status} />
                  <PaymentBadge status={b.paymentStatus} />
                  <span className="font-semibold tabular-nums">{formatMoney(b.totalAmount, b.currency)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="mt-6 text-slate-600">You have no bookings yet. <Link href="/" className="text-sky-800 underline">Find a trip</Link>.</p>}
    </main>
  );
}
