// The flight e-ticket as a PDF: booking and airline references, every traveller's ticket number, the flights
// in each airport's local time, baggage and fare rules. Made only once every ticket is issued.
import "server-only";
import { airportName } from "@/lib/airports";
import type { BookingDetail } from "@/lib/bookings/service";
import { formatMoney } from "@/lib/money";
import { createPdf, GREY, NAVY } from "@/lib/pdf";
import { duration } from "./results";
import { fareRuleLines, isFlightSnapshot } from "./booking";

const when = (local: string) => {
  const d = new Date(`${local.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return `${d} ${local.slice(11, 16)}`;
};

export async function eTicketPdf(booking: BookingDetail): Promise<Uint8Array> {
  const { bold, write, row, heading, gap, save } = await createPdf(`E-ticket ${booking.reference}`);
  write("EW Travel", { size: 22, font: bold, color: NAVY });
  write("East West Travel Sdn. Bhd.", { color: GREY });
  gap(14);
  write("Electronic ticket itinerary and receipt", { size: 16, font: bold });
  gap(6);
  row("Booking reference", booking.reference);
  row("Booked by", booking.contactName);
  row("Total paid", formatMoney(booking.totalAmount, booking.currency));

  for (const item of booking.items) {
    const s = item.snapshot;
    if (!isFlightSnapshot(s)) continue;
    row("Airline", s.owner.name);
    if (item.supplierReference) row("Airline reference (PNR)", item.supplierReference);
    row("Fare", `${s.fare.name}`);

    heading("Travellers and ticket numbers");
    for (const t of booking.travellers) {
      row(t.fullName, `Ticket ${t.ticketNumber ?? "-"}`);
      const extras = s.extras.filter((x) => x.passengerId === t.id).map((x) => x.name);
      if (extras.length) row("", `Extras: ${extras.join(", ")}`);
    }

    s.slices.forEach((slice, i) => {
      heading(`Flight ${i + 1}: ${airportName(slice.from)} to ${airportName(slice.to)}`);
      for (const g of slice.segments) {
        row(`${g.carrierName} ${g.flightNumber}`, `${g.aircraft} · ${duration(g.durationMin)}`);
        row("Departs", `${when(g.departLocal)}  ${airportName(g.from)}`);
        row("Arrives", `${when(g.arriveLocal)}  ${airportName(g.to)}`);
        gap(4);
      }
    });

    heading("Baggage and fare rules");
    for (const line of fareRuleLines(s.fare)) write(`- ${line}`);
    if (s.testData) {
      gap(10);
      write("TEST TICKET: made with test flight data. It is not valid for travel.", { font: bold });
    }
  }
  gap(16);
  write("Times are local to each airport. Check in at least 2 hours before domestic flights and 3 hours before international flights.", { color: GREY });
  write("Bring the passport or ID used for this booking. To change or cancel, use My Bookings or contact EW Travel.", { color: GREY });
  return save();
}
