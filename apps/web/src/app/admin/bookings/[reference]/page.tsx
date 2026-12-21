import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingBadge, CaseBadge, PaymentBadge } from "@/components/booking-parts";
import { requireStaff } from "@/lib/auth/current";
import { CASE_KIND, dateMY, dateTimeMY, FULFILMENT_STATUS, NEXT_STATUS } from "@/lib/bookings/labels";
import { getBooking, hasVoucher } from "@/lib/bookings/service";
import { formatMoney } from "@/lib/money";
import { CaseReply, ItemForm, StatusButtons, SupplierButton } from "./forms";

export default async function AdminBookingPage({ params }: { params: Promise<{ reference: string }> }) {
  const actor = await requireStaff("bookings.read");
  const booking = await getBooking((await params).reference);
  if (!booking) notFound();
  const canManage = actor.permissions.has("bookings.manage");
  const open = booking.status === "pending" || booking.status === "confirmed";
  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <div>
        <Link href="/admin/bookings" className="text-sm text-sky-800 underline">Back to bookings</Link>
        <h1 className="mt-2 text-2xl font-semibold">Booking {booking.reference}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <BookingBadge status={booking.status} /><PaymentBadge status={booking.paymentStatus} />
          {hasVoucher(booking) ? <a href={`/account/bookings/${booking.reference}/voucher`} className="text-sm text-sky-800 underline">Voucher (PDF)</a> : null}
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
        <dt className="text-slate-500">Total</dt><dd>{formatMoney(booking.totalAmount, booking.currency)}, price checked {dateTimeMY(booking.priceCheckedAt)}</dd>
        <dt className="text-slate-500">Travellers</dt><dd>{booking.travellers.map((t) => t.fullName).join(", ")}</dd>
        {booking.customerNote ? <><dt className="text-slate-500">Note</dt><dd className="whitespace-pre-line">{booking.customerNote}</dd></> : null}
        <dt className="text-slate-500">Booked</dt><dd>{dateTimeMY(booking.createdAt)}, by {booking.source === "staff" ? "staff" : "the customer"}</dd>
      </dl>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Items</h2>
        {booking.items.map((item) => (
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
