// Words shown for each status. Safe to use in the browser.
export const BOOKING_STATUS = {
  draft: "Draft",
  pending: "Waiting for confirmation",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  failed: "Failed",
} as const;
export const PAYMENT_STATUS = {
  unpaid: "Not paid",
  deposit_paid: "Deposit paid",
  paid: "Paid",
  partially_refunded: "Partly refunded",
  refunded: "Refunded",
} as const;
export const FULFILMENT_STATUS = {
  pending: "Not sent to supplier",
  requested: "Requested from supplier",
  confirmed: "Confirmed",
  issued: "Issued",
  failed: "Failed",
  cancelled: "Cancelled",
} as const;
export const CASE_STATUS = {
  open: "Open",
  in_progress: "In progress",
  approved: "Approved",
  rejected: "Not approved",
  closed: "Closed",
} as const;
export const CASE_KIND = { cancellation: "Cancellation", change: "Change" } as const;
export const PAYMENT_STATE = {
  created: "Waiting for payment",
  pending: "Processing",
  succeeded: "Paid",
  failed: "Failed",
  expired: "Not finished",
} as const;
export const PAYMENT_PURPOSE = { full: "Full payment", deposit: "Deposit", balance: "Balance" } as const;
export const PAYMENT_METHOD: Record<string, string> = { card: "Card", fpx: "FPX online banking", grabpay: "GrabPay", bank_transfer: "Bank transfer" };
export const REFUND_STATE = {
  requested: "Requested",
  approved: "Approved",
  processing: "Processing",
  succeeded: "Refunded",
  failed: "Failed",
  rejected: "Not approved",
} as const;

export type BookingStatus = keyof typeof BOOKING_STATUS;

/** Which booking status may follow which. Payment status is separate and never moves these by itself. */
export const NEXT_STATUS: Record<BookingStatus, BookingStatus[]> = {
  draft: ["pending", "cancelled"],
  pending: ["confirmed", "cancelled", "failed"],
  confirmed: ["completed", "cancelled"],
  failed: ["pending", "cancelled"],
  completed: [],
  cancelled: [],
};

const zone = { timeZone: "Asia/Kuala_Lumpur" } as const;
export const dateMY = (d: Date | null) => (d ? d.toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric", ...zone }) : "—");
export const dateTimeMY = (d: Date | null) => (d ? d.toLocaleString("en-MY", { dateStyle: "medium", timeStyle: "short", ...zone }) : "—");
