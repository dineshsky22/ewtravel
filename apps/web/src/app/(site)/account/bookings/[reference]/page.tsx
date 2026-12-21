import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingBadge, CaseBadge, PaymentBadge } from "@/components/booking-parts";
import { FormMessage } from "@/components/form";
import { requireUser } from "@/lib/auth/current";
import { CASE_KIND, dateMY, dateTimeMY } from "@/lib/bookings/labels";
import { getCustomerBooking, hasVoucher, type Snapshot } from "@/lib/bookings/service";
import { formatMoney } from "@/lib/money";
import { CaseForm } from "./case-form";

export const metadata: Metadata = { title: "Booking | EW Travel" };

export default async function MyBookingPage({ params, searchParams }: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { reference } = await params;
  const user = await requireUser(`/account/bookings/${reference}`);
  const booking = await getCustomerBooking(user.id, reference);
  if (!booking) notFound();
  const isNew = (await searchParams).new && booking.status === "pending";
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
      <div>
        <Link href="/account/bookings" className="text-sm text-sky-800 underline">My bookings</Link>
        <h1 className="mt-2 text-2xl font-semibold">Booking {booking.reference}</h1>
        <div className="mt-2 flex flex-wrap gap-2"><BookingBadge status={booking.status} /><PaymentBadge status={booking.paymentStatus} /></div>
      </div>
      {isNew ? <FormMessage success={`Thank you. We received your booking and emailed ${booking.contactEmail}. We will email you again when it is confirmed.`} /> : null}
      {hasVoucher(booking) ? (
        <a href={`/account/bookings/${booking.reference}/voucher`} className="self-start rounded-md bg-sky-800 px-4 py-2 font-medium text-white hover:bg-sky-900">Download voucher (PDF)</a>
      ) : null}

      {booking.items.map((item) => {
        const s = item.snapshot as Snapshot;
        return (
          <section key={item.id} className="rounded-xl border border-slate-200 p-5">
            <h2 className="text-lg font-semibold">{item.title}</h2>
            <p className="mt-1 text-slate-600">{dateMY(item.startsAt)} · {item.quantity} × {formatMoney(s.unitAmount, booking.currency)}</p>
            {s.inclusions.length ? <><h3 className="mt-4 font-medium">Included</h3><ul className="list-disc pl-5">{s.inclusions.map((x) => <li key={x}>{x}</li>)}</ul></> : null}
            {s.cancellationPolicy ? <><h3 className="mt-4 font-medium">Cancellation policy</h3><p className="whitespace-pre-line">{s.cancellationPolicy}</p></> : null}
          </section>
        );
      })}

      <dl className="grid grid-cols-[8rem_1fr] gap-y-2">
        <dt className="text-slate-500">Total</dt><dd className="font-semibold">{formatMoney(booking.totalAmount, booking.currency)}</dd>
        <dt className="text-slate-500">Contact</dt><dd>{booking.contactName}, {booking.contactEmail}{booking.contactPhone ? `, ${booking.contactPhone}` : ""}</dd>
        <dt className="text-slate-500">Travellers</dt><dd>{booking.travellers.map((t) => t.fullName).join(", ")}</dd>
        {booking.customerNote ? <><dt className="text-slate-500">Note</dt><dd className="whitespace-pre-line">{booking.customerNote}</dd></> : null}
        <dt className="text-slate-500">Booked</dt><dd>{dateTimeMY(booking.createdAt)}</dd>
      </dl>

      {booking.cases.length ? (
        <section>
          <h2 className="text-lg font-semibold">Your requests</h2>
          <ul className="mt-3 flex flex-col gap-3">
            {booking.cases.map((c) => (
              <li key={c.id} className="rounded-xl border border-slate-200 p-4">
                <p className="flex flex-wrap items-center gap-2"><strong>{c.caseNumber}</strong> {CASE_KIND[c.kind]} <CaseBadge status={c.status} /></p>
                <p className="mt-2 whitespace-pre-line text-slate-700">{c.message}</p>
                {c.resolution ? <p className="mt-2 whitespace-pre-line border-l-4 border-sky-700 pl-3">{c.resolution}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {booking.status === "pending" || booking.status === "confirmed" ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Change or cancel</h2>
          <CaseForm reference={booking.reference} />
        </section>
      ) : null}
    </main>
  );
}
