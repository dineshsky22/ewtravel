import { getCurrentUser } from "@/lib/auth/current";
import { getBooking } from "@/lib/bookings/service";
import { hasETicket } from "@/lib/flights/booking";
import { eTicketPdf } from "@/lib/flights/eticket";

/** The flight e-ticket PDF, for the customer who owns the booking and for staff who can see bookings. */
export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  const user = await getCurrentUser();
  const booking = user ? await getBooking((await params).reference) : null;
  const allowed = booking && user && (booking.customerId === user.id || user.permissions.has("bookings.read"));
  if (!allowed || !hasETicket(booking)) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await eTicketPdf(booking)), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="e-ticket-${booking.reference}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
