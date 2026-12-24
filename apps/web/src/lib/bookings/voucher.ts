import "server-only";
import { formatMoney } from "@/lib/money";
import { createPdf, GREY, NAVY } from "@/lib/pdf";
import { dateMY, FULFILMENT_STATUS, PAYMENT_STATUS } from "./labels";
import { isHotelSnapshot } from "@/lib/hotels/booking";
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
  row("Payment", booking.payAtProperty ? "At the hotel" : PAYMENT_STATUS[booking.paymentStatus]);
  row("Total", formatMoney(booking.totalAmount, booking.currency));

  for (const item of booking.items) {
    if (isHotelSnapshot(item.snapshot)) {
      const h = item.snapshot;
      heading(`${h.hotel.name} ${"*".repeat(h.hotel.stars)}`);
      row("Address", h.hotel.address);
      row("Hotel confirmation", item.supplierReference ?? "Waiting for the hotel");
      row("Check-in", `${h.checkin}, from ${h.hotel.checkInFrom}`);
      row("Check-out", `${h.checkout}, by ${h.hotel.checkOutBy}`);
      row("Nights", String(h.nights));
      h.rooms.forEach((r, i) => row(`Room ${i + 1}`, `${r.name}, ${r.board === "breakfast" ? "breakfast included" : "room only"}. Guest: ${r.leadGuest}. ${r.adults} adult${r.adults > 1 ? "s" : ""}${r.childAges.length ? `, children aged ${r.childAges.join(", ")}` : ""}.`));
      row("Payment", booking.payAtProperty ? `Pay ${formatMoney(booking.totalAmount, booking.currency)} at the hotel` : PAYMENT_STATUS[booking.paymentStatus]);
      if (h.atHotel) row("At the hotel", `${formatMoney(h.atHotel, booking.currency)} tourism tax for foreign guests`);
      if (h.specialRequests) row("Requests", h.specialRequests);
      row("Cancellation", h.cancellationPolicy);
      if (h.testData) row("Note", "Test booking, not valid for a stay.");
      continue;
    }
    const s = item.snapshot as Snapshot;
    heading(item.title);
    row("Date", dateMY(item.startsAt));
    if (s.lines) s.lines.forEach((l) => row(l.label, `${l.quantity} × ${formatMoney(l.amount, booking.currency)}`));
    else row("Quantity", String(item.quantity));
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
