import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingBadge, CaseBadge, PaymentBadge, PaymentStateBadge, RefundBadge } from "@/components/booking-parts";
import { requireStaff } from "@/lib/auth/current";
import { CASE_KIND, dateMY, dateTimeMY, FULFILMENT_STATUS, NEXT_STATUS, PAYMENT_METHOD, PAYMENT_PURPOSE } from "@/lib/bookings/labels";
import { BookedFlight } from "@/components/flights/booked-flight";
import { BookedHotel } from "@/components/hotels/booked-hotel";
import { isHotelSnapshot } from "@/lib/hotels/booking";
import { getBooking, getPassportEnds, hasVoucher } from "@/lib/bookings/service";
import { hasETicket, isFlightSnapshot } from "@/lib/flights/booking";
import { formatMoney } from "@/lib/money";
import { listBookingPayments, overpaidBy, paymentOptions } from "@/lib/payments/service";
import { CheckPayment, CheckRefund, RefundForm } from "../../payments/forms";
import { CaseReply, CheckTicketsButton, ItemForm, StatusButtons, SupplierButton } from "./forms";

export default async function AdminBookingPage({ params }: { params: Promise<{ reference: string }> }) {
  const actor = await requireStaff("bookings.read");
  const booking = await getBooking((await params).reference);
  if (!booking) notFound();
  const canManage = actor.permissions.has("bookings.manage");
  const open = booking.status === "pending" || booking.status === "confirmed";
  const canSeePayments = actor.permissions.has("payments.read");
  const canRefund = actor.permissions.has("payments.refund");
  const [history, options] = await Promise.all([listBookingPayments(booking.id), paymentOptions(booking)]);
  const extra = overpaidBy(booking, options);
  const passports = booking.items.some((i) => i.type === "flight") ? await getPassportEnds(booking.id) : {};
  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <div>
        <Link href="/admin/bookings" className="text-sm text-sky-800 underline">Back to bookings</Link>
        <h1 className="mt-2 text-2xl font-semibold">Booking {booking.reference}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <BookingBadge status={booking.status} /><PaymentBadge status={booking.paymentStatus} />
          {hasVoucher(booking) ? <a href={`/account/bookings/${booking.reference}/voucher`} className="text-sm text-sky-800 underline">Voucher (PDF)</a> : null}
          {hasETicket(booking) ? <a href={`/account/bookings/${booking.reference}/e-ticket`} className="text-sm text-sky-800 underline">E-ticket (PDF)</a> : null}
        </div>
      </div>

      <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        <dt className="text-slate-500">Customer</dt>
        <dd>
          {booking.contactName}, {booking.contactEmail}{booking.contactPhone ? `, ${booking.contactPhone}` : ""}{" "}
          {booking.customerId ? (
            actor.permissions.has("users.read") ? <Link href={`/admin/users/${booking.customerId}`} className="text-sky-800 underline">account</Link> : null
          ) : <span className="text-slate-500">(no account yet: it appears in My Bookings once they sign up and confirm this email)</span>}
        </dd>
        <dt className="text-slate-500">Total</dt><dd>{formatMoney(booking.totalAmount, booking.currency)}{booking.discountAmount ? ` after ${formatMoney(booking.discountAmount, booking.currency)} promotion` : ""}, price checked {dateTimeMY(booking.priceCheckedAt)}</dd>
        <dt className="text-slate-500">Paid</dt>
        <dd>
          {formatMoney(options.paid, booking.currency)}{options.refunded ? `, refunded ${formatMoney(options.refunded, booking.currency)}` : ""}
          {booking.depositAmount ? `. Deposit ${formatMoney(booking.depositAmount, booking.currency)}, balance due ${dateMY(new Date(`${booking.balanceDueOn}T00:00:00+08:00`))}` : ""}
        </dd>
        <dt className="text-slate-500">Travellers</dt><dd>{booking.travellers.map((t) => t.fullName).join(", ")}</dd>
        {booking.customerNote ? <><dt className="text-slate-500">Note</dt><dd className="whitespace-pre-line">{booking.customerNote}</dd></> : null}
        <dt className="text-slate-500">Booked</dt><dd>{dateTimeMY(booking.createdAt)}, by {booking.source === "staff" ? "staff" : "the customer"}</dd>
      </dl>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Items</h2>
        {booking.payAtProperty ? <p className="rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900">The customer pays at the hotel. Nothing is collected online.</p> : null}
        {booking.items.map((item) => isHotelSnapshot(item.snapshot) ? (
          <div key={item.id} className="flex flex-col gap-3">
            <BookedHotel s={item.snapshot} status={item.fulfilmentStatus} confirmation={item.supplierReference} currency={booking.currency} staff />
            {canManage && open && item.fulfilmentStatus !== "pending" ? (
              <ItemForm itemId={item.id} status={item.fulfilmentStatus} reference={item.supplierReference ?? ""} confirmed={booking.status === "confirmed"} />
            ) : null}
          </div>
        ) : isFlightSnapshot(item.snapshot) ? (
          <BookedFlight key={item.id} s={item.snapshot} status={item.fulfilmentStatus} pnr={item.supplierReference} travellers={booking.travellers}
            currency={booking.currency} paid={options.paid > 0} passports={passports}>
            {canManage && open && item.fulfilmentStatus === "requested" ? (
              <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4">
                {item.supplierReference ? <CheckTicketsButton itemId={item.id} /> : null}
                <ItemForm itemId={item.id} status={item.fulfilmentStatus} reference={item.supplierReference ?? ""} confirmed={booking.status === "confirmed"} flight />
              </div>
            ) : null}
          </BookedFlight>
        ) : (
          <div key={item.id} className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
            <p><strong>{item.title}</strong>, {dateMY(item.startsAt)}, quantity {item.quantity}, {formatMoney(item.amount, booking.currency)}</p>
            <p className="text-sm text-slate-600">{FULFILMENT_STATUS[item.fulfilmentStatus]}{item.supplierReference ? `, supplier reference ${item.supplierReference}` : ""}</p>
            {canManage && open && item.fulfilmentStatus !== "pending" ? (
              <ItemForm itemId={item.id} status={item.fulfilmentStatus} reference={item.supplierReference ?? ""} confirmed={booking.status === "confirmed"} />
            ) : null}
          </div>
        ))}
        {canManage && booking.status === "pending" && booking.items.some((i) => i.fulfilmentStatus === "pending") ? (
          <SupplierButton bookingId={booking.id} unpaid={booking.paymentStatus === "unpaid"} />
        ) : null}
      </section>

      {canSeePayments ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Payments</h2>
          {extra > 0 ? (
            <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {booking.status === "cancelled" || booking.status === "failed" ? "This booking is closed but still holds" : "The customer paid more than the total by"} {formatMoney(extra, booking.currency)}. Refund it below.
            </p>
          ) : null}
          {history.length === 0 ? <p className="text-sm text-slate-500">No payments yet. The customer pays from My Bookings.</p> : null}
          {history.map((p) => {
            const held = p.amount - p.refunds.filter((x) => x.state !== "failed" && x.state !== "rejected").reduce((sum, x) => sum + x.amount, 0);
            return (
              <div key={p.id} className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <strong>{PAYMENT_PURPOSE[p.purpose]} {formatMoney(p.amount, p.currency)}</strong> <PaymentStateBadge state={p.state} />
                  <span className="text-slate-600">{p.method ? PAYMENT_METHOD[p.method] ?? p.method : ""} · started {dateTimeMY(p.createdAt)}{p.paidAt ? `, paid ${dateTimeMY(p.paidAt)}` : ""}</span>
                </p>
                {p.gatewayReference ? <p className="text-slate-500">Stripe: {p.gatewayReference}</p> : null}
                {p.failureReason ? <p className="text-slate-600">{p.failureReason}</p> : null}
                {p.state === "created" || p.state === "pending" ? <CheckPayment paymentId={p.id} /> : null}
                {p.refunds.map((x) => (
                  <div key={x.id} className="flex flex-col gap-1 border-l-4 border-slate-200 pl-3">
                    <p className="flex flex-wrap items-center gap-2">Refund {formatMoney(x.amount, p.currency)} <RefundBadge state={x.state} />
                      <span className="text-slate-600">{x.method === "bank_transfer" ? `bank transfer ${x.gatewayReference ?? ""}` : x.gatewayReference ?? ""} · {dateTimeMY(x.createdAt)}</span></p>
                    {x.reason ? <p className="text-slate-600">{x.reason}</p> : null}
                    {x.failureReason ? <p className="text-red-700">{x.failureReason}</p> : null}
                    {x.state === "processing" && x.method === "gateway" ? <CheckRefund refundId={x.id} /> : null}
                  </div>
                ))}
                {canRefund && p.state === "succeeded" ? (
                  <RefundForm paymentId={p.id} max={(Math.max(0, held) / 100).toFixed(2)} maxLabel={formatMoney(Math.max(0, held), p.currency)} canStripe={(p.gateway === "stripe" || p.gateway === "demo") && Boolean(p.gatewayReference)} />
                ) : null}
              </div>
            );
          })}
        </section>
      ) : null}

      {booking.cases.length ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Customer requests</h2>
          {booking.cases.map((c) => (
            <div key={c.id} className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <p className="flex flex-wrap items-center gap-2"><strong>{c.caseNumber}</strong> {CASE_KIND[c.kind]} <CaseBadge status={c.status} /> <span className="text-sm text-slate-500">{dateTimeMY(c.createdAt)}</span></p>
              <p className="whitespace-pre-line">{c.message}</p>
              {c.resolution ? <p className="whitespace-pre-line border-l-4 border-sky-700 pl-3">{c.resolution}</p> : null}
              {actor.permissions.has("cases.manage") && (c.status === "open" || c.status === "in_progress") ? <CaseReply caseId={c.id} kind={c.kind} taken={c.status === "in_progress"} /> : null}
            </div>
          ))}
        </section>
      ) : null}

      {canManage ? <StatusButtons bookingId={booking.id} next={NEXT_STATUS[booking.status].filter((s) => s !== "confirmed")} /> : null}
    </div>
  );
}
