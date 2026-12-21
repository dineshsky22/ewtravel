import { getCurrentUser } from "@/lib/auth/current";
import { getBooking, hasVoucher } from "@/lib/bookings/service";
import { voucherPdf } from "@/lib/bookings/voucher";

/** The voucher PDF, for the customer who owns the booking and for staff who can see bookings. */
export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  const user = await getCurrentUser();
  const booking = user ? await getBooking((await params).reference) : null;
  const allowed = booking && user && (booking.customerId === user.id || user.permissions.has("bookings.read"));
  if (!allowed || !hasVoucher(booking)) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await voucherPdf(booking)), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="voucher-${booking.reference}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
