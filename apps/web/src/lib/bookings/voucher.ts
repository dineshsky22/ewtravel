import "server-only";
import { formatMoney } from "@/lib/money";
import { createPdf, GREY, NAVY } from "@/lib/pdf";
import { dateMY, FULFILMENT_STATUS, PAYMENT_STATUS } from "./labels";
import type { BookingDetail, Snapshot } from "./service";

/** The booking voucher as a PDF. */
export async function voucherPdf(booking: BookingDetail): Promise<Uint8Array> {
  const { bold, write, row, heading, gap, save } = await createPdf(`Voucher ${booking.reference}`);
  write("EW Travel", { size: 22, font: bold, color: NAVY });
  write("East West Travel Sdn. Bhd.", { color: GREY });
  gap(14);
  write("Booking voucher", { size: 16, font: bold });
  gap(6);
  row("Reference", booking.reference);
  row("Booked by", booking.contactName);
  row("Booked on", dateMY(booking.createdAt));
  row("Payment", PAYMENT_STATUS[booking.paymentStatus]);
  row("Total", formatMoney(booking.totalAmount, booking.currency));

  for (const item of booking.items) {
    const s = item.snapshot as Snapshot;
    heading(item.title);
    row("Date", dateMY(item.startsAt));
    row("Quantity", String(item.quantity));
    row("Status", FULFILMENT_STATUS[item.fulfilmentStatus]);
    if (item.supplierReference) row("Supplier reference", item.supplierReference);
    if (s.inclusions.length) row("Includes", s.inclusions.join("; "));
    if (s.cancellationPolicy) row("Cancellation", s.cancellationPolicy);
  }
  if (booking.travellers.length) {
    heading("Travellers");
    booking.travellers.forEach((t, i) => write(`${i + 1}. ${t.fullName}`));
  }
  gap(16);
  write("Show this voucher to the provider, printed or on your phone.", { color: GREY });
  return save();
}
