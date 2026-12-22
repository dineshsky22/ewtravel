import { BOOKING_STATUS, CASE_STATUS, PAYMENT_STATE, PAYMENT_STATUS, REFUND_STATE } from "@/lib/bookings/labels";

const GOOD = "bg-emerald-50 text-emerald-800";
const BAD = "bg-red-50 text-red-800";
const WAIT = "bg-amber-50 text-amber-900";
const PLAIN = "bg-slate-100 text-slate-700";

function Badge({ style, children }: { style: string; children: React.ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${style}`}>{children}</span>;
}

export function BookingBadge({ status }: { status: keyof typeof BOOKING_STATUS }) {
  const style = status === "confirmed" || status === "completed" ? GOOD : status === "pending" ? WAIT : status === "draft" ? PLAIN : BAD;
  return <Badge style={style}>{BOOKING_STATUS[status]}</Badge>;
}

export function PaymentBadge({ status }: { status: keyof typeof PAYMENT_STATUS }) {
  return <Badge style={status === "paid" ? GOOD : status === "unpaid" ? WAIT : PLAIN}>{PAYMENT_STATUS[status]}</Badge>;
}

export function CaseBadge({ status }: { status: keyof typeof CASE_STATUS }) {
  return <Badge style={status === "approved" ? GOOD : status === "rejected" ? BAD : status === "closed" ? PLAIN : WAIT}>{CASE_STATUS[status]}</Badge>;
}

export function PaymentStateBadge({ state }: { state: keyof typeof PAYMENT_STATE }) {
  return <Badge style={state === "succeeded" ? GOOD : state === "failed" ? BAD : state === "expired" ? PLAIN : WAIT}>{PAYMENT_STATE[state]}</Badge>;
}

export function RefundBadge({ state }: { state: keyof typeof REFUND_STATE }) {
  return <Badge style={state === "succeeded" ? GOOD : state === "failed" || state === "rejected" ? BAD : WAIT}>{REFUND_STATE[state]}</Badge>;
}
