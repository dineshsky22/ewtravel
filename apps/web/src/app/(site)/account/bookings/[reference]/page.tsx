import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingBadge, CaseBadge, PaymentBadge, PaymentStateBadge, RefundBadge } from "@/components/booking-parts";
import { FormMessage } from "@/components/form";
import { requireUser } from "@/lib/auth/current";
import { CASE_KIND, dateMY, dateTimeMY, PAYMENT_METHOD, PAYMENT_PURPOSE } from "@/lib/bookings/labels";
import { BookedFlight } from "@/components/flights/booked-flight";
import { BookedHotel } from "@/components/hotels/booked-hotel";
import { canCancelFree, isHotelSnapshot } from "@/lib/hotels/booking";
import { getCustomerBooking, hasVoucher, type Snapshot } from "@/lib/bookings/service";
import { hasETicket, isFlightSnapshot } from "@/lib/flights/booking";
import { formatMoney } from "@/lib/money";
import { listBookingPayments, paymentOptions, syncPayment } from "@/lib/payments/service";
import { demoPayments, getStripe } from "@/lib/payments/stripe";
import { isUuid } from "@/lib/validate";
import { CancelHotelForm } from "./cancel-hotel";
import { CaseForm } from "./case-form";
import { PayForm } from "./pay-form";

const RETURN_MESSAGE = {
  succeeded: { success: "Thank you. We received your payment and emailed you a receipt." },
  pending: { success: "Your bank is still processing the payment. We will email you when it is done." },
  failed: { error: "The payment did not go through. No money was taken. You can try again below." },
  expired: { error: "The payment page closed before you paid. No money was taken. You can pay below." },
  cancelled: { error: "You left the payment page. No money was taken. You can pay below." },
  created: { success: "We are waiting for Stripe to confirm your payment. Refresh this page in a minute." },
} as const;
/** Customers see payments that took money or failed, not pages they left unfinished. */
const shown = (p: { state: string }) => p.state !== "created" && p.state !== "expired";

export const metadata: Metadata = { title: "Booking | EW Travel" };

export default async function MyBookingPage({ params, searchParams }: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { reference } = await params;
  const user = await requireUser(`/account/bookings/${reference}`);
  const query = await searchParams;
  let booking = await getCustomerBooking(user.id, reference);
  if (!booking) notFound();

  // Back from Stripe's page: ask Stripe what happened, in case its webhook has not arrived yet.
  const paymentId = typeof query.payment === "string" && isUuid(query.payment) ? query.payment : null;
  const payments = await listBookingPayments(booking.id);
  let returned: (typeof RETURN_MESSAGE)[keyof typeof RETURN_MESSAGE] | null = null;
  const back = payments.find((p) => p.id === paymentId);
  if (back) {
    const state = (await syncPayment(back.id)).state;
    returned = RETURN_MESSAGE[state === "created" && query.cancelled ? "cancelled" : state];
    booking = (await getCustomerBooking(user.id, reference))!;
  }
  const history = back ? await listBookingPayments(booking.id) : payments;
  const options = await paymentOptions(booking);
  const online = getStripe() !== null || demoPayments();
  const isNew = query.new && (booking.status === "pending" || (booking.payAtProperty && booking.status === "confirmed"));
  const freeUntil = canCancelFree(booking);
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
      <div>
        <Link href="/account/bookings" className="text-sm text-sky-800 underline">My bookings</Link>
        <h1 className="mt-2 text-2xl font-semibold">Booking {booking.reference}</h1>
        <div className="mt-2 flex flex-wrap gap-2"><BookingBadge status={booking.status} /><PaymentBadge status={booking.paymentStatus} /></div>
      </div>
      {isNew ? <FormMessage success={booking.items.some((i) => i.type === "flight")
        ? `Your flight booking is saved and we emailed ${booking.contactEmail}. Pay below to book the seats; the airline then issues your e-ticket.`
        : booking.payAtProperty
        ? `Your hotel booking is saved and we emailed ${booking.contactEmail}. You pay at the hotel.`
        : booking.items.some((i) => i.type === "hotel")
        ? `Your hotel booking is saved and we emailed ${booking.contactEmail}. Pay below to book the rooms; your voucher follows once the hotel confirms.`
        : `Thank you. We received your booking and emailed ${booking.contactEmail}. We will email you again when it is confirmed.`} /> : null}
      {returned ? <FormMessage {...returned} /> : null}
      {query.cancelled && booking.status === "cancelled" ? <FormMessage success="Your booking is cancelled free of charge. We emailed you the details." /> : null}
      {booking.status === "confirmed" && booking.payAtProperty ? <FormMessage success="Your rooms are confirmed. You pay the hotel when you check in." /> : null}
      {hasETicket(booking) ? (
        <a href={`/account/bookings/${booking.reference}/e-ticket`} className="self-start rounded-md bg-sky-800 px-4 py-2 font-medium text-white hover:bg-sky-900">Download e-ticket (PDF)</a>
      ) : null}
      {hasVoucher(booking) ? (
        <a href={`/account/bookings/${booking.reference}/voucher`} className="self-start rounded-md bg-sky-800 px-4 py-2 font-medium text-white hover:bg-sky-900">Download voucher (PDF)</a>
      ) : null}

      {booking.items.map((item) => {
        if (isHotelSnapshot(item.snapshot)) {
          return <BookedHotel key={item.id} s={item.snapshot} status={item.fulfilmentStatus} confirmation={item.supplierReference} currency={booking.currency} />;
        }
        if (isFlightSnapshot(item.snapshot)) {
          return <BookedFlight key={item.id} s={item.snapshot} status={item.fulfilmentStatus} pnr={item.supplierReference} travellers={booking.travellers} currency={booking.currency} paid={options.paid > 0} />;
        }
        const s = item.snapshot as Snapshot;
        return (
          <section key={item.id} className="rounded-xl border border-slate-200 p-5">
            <h2 className="text-lg font-semibold">{item.title}</h2>
            <p className="mt-1 text-slate-600">{dateMY(item.startsAt)}{s.lines ? "" : ` · ${item.quantity} × ${formatMoney(s.unitAmount, booking.currency)}`}</p>
            {s.lines ? <ul className="mt-2 text-sm text-slate-700">{s.lines.map((l) => <li key={l.key}>{l.quantity} × {l.label}, {formatMoney(l.amount, booking.currency)}</li>)}</ul> : null}
            {s.inclusions.length ? <><h3 className="mt-4 font-medium">Included</h3><ul className="list-disc pl-5">{s.inclusions.map((x) => <li key={x}>{x}</li>)}</ul></> : null}
            {s.cancellationPolicy ? <><h3 className="mt-4 font-medium">Cancellation policy</h3><p className="whitespace-pre-line">{s.cancellationPolicy}</p></> : null}
          </section>
        );
      })}

      <dl className="grid grid-cols-[8rem_1fr] gap-y-2">
        <dt className="text-slate-500">Total</dt><dd className="font-semibold">{formatMoney(booking.totalAmount, booking.currency)}{booking.discountAmount ? <span className="font-normal text-slate-600"> (after {formatMoney(booking.discountAmount, booking.currency)} off)</span> : null}</dd>
        <dt className="text-slate-500">Contact</dt><dd>{booking.contactName}, {booking.contactEmail}{booking.contactPhone ? `, ${booking.contactPhone}` : ""}</dd>
        <dt className="text-slate-500">Travellers</dt><dd>{booking.travellers.map((t) => t.fullName).join(", ")}</dd>
        {booking.customerNote ? <><dt className="text-slate-500">Note</dt><dd className="whitespace-pre-line">{booking.customerNote}</dd></> : null}
        <dt className="text-slate-500">Booked</dt><dd>{dateTimeMY(booking.createdAt)}</dd>
      </dl>

      <section className="rounded-xl border border-slate-200 p-5">
        <h2 className="text-lg font-semibold">Payment</h2>
        <dl className="mt-3 grid grid-cols-[8rem_1fr] gap-y-2">
          {booking.payAtProperty ? <><dt className="text-slate-500">Pay at hotel</dt><dd>{formatMoney(booking.totalAmount, booking.currency)}, when you check in</dd></>
            : <><dt className="text-slate-500">Paid</dt><dd>{formatMoney(options.paid, booking.currency)} of {formatMoney(booking.totalAmount, booking.currency)}</dd></>}
          {options.refunded ? <><dt className="text-slate-500">Refunded</dt><dd>{formatMoney(options.refunded, booking.currency)}</dd></> : null}
          {options.due && options.paid ? <><dt className="text-slate-500">Balance</dt><dd className="font-semibold">{formatMoney(options.due, booking.currency)}{booking.balanceDueOn ? `, to pay by ${dateMY(new Date(`${booking.balanceDueOn}T00:00:00+08:00`))}` : ""}</dd></> : null}
        </dl>
        <div className="mt-4">
          {options.processing ? <p className="text-slate-700">Your bank is still processing a payment. We will email you when it is done.</p>
            : options.due && online ? (
              <PayForm reference={booking.reference} due={formatMoney(options.due, booking.currency)}
                deposit={options.deposit ? formatMoney(options.deposit, booking.currency) : null}
                balanceDueOn={booking.balanceDueOn ? dateMY(new Date(`${booking.balanceDueOn}T00:00:00+08:00`)) : null} />
            ) : options.due ? <p className="text-slate-700">Online payment is not available yet. Contact us to pay.</p> : null}
        </div>
        {history.some(shown) ? (
          <ul className="mt-4 flex flex-col gap-2 border-t border-slate-200 pt-4 text-sm">
            {history.filter(shown).map((p) => (
              <li key={p.id}>
                <span className="flex flex-wrap items-center gap-2">
                  {dateTimeMY(p.paidAt ?? p.createdAt)} · {PAYMENT_PURPOSE[p.purpose]} {formatMoney(p.amount, p.currency)}
                  {p.method ? ` · ${PAYMENT_METHOD[p.method] ?? p.method}` : ""} <PaymentStateBadge state={p.state} />
                </span>
                {p.refunds.filter((x) => x.state !== "failed").map((x) => (
                  <span key={x.id} className="ml-4 mt-1 flex flex-wrap items-center gap-2 text-slate-600">Refund {formatMoney(x.amount, p.currency)} <RefundBadge state={x.state} /></span>
                ))}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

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
      {freeUntil ? <CancelHotelForm reference={booking.reference} until={freeUntil} refund={options.paid - options.refunded > 0 ? formatMoney(options.paid - options.refunded, booking.currency) : null} /> : null}
      {booking.status === "pending" || booking.status === "confirmed" ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Change or cancel</h2>
          <CaseForm reference={booking.reference} />
        </section>
      ) : null}
    </main>
  );
}
