// The signed-in customer's bookings, newest first, for the apps' trips screen.
import { apiError, apiOk, bearerToken } from "@/lib/api/http";
import { userForSessionToken } from "@/lib/auth/service";
import { listCustomerBookings } from "@/lib/bookings/service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token = bearerToken(request);
  const user = token ? await userForSessionToken(token) : null;
  if (!user) return apiError(401, "unauthorized", "Sign in again.");
  if (user.kind !== "customer") return apiError(403, "customers_only", "Staff use the admin instead.");
  const rows = await listCustomerBookings(user.id);
  return apiOk({
    bookings: rows.map((b) => ({
      reference: b.reference, status: b.status, paymentStatus: b.paymentStatus, title: b.title,
      totalAmount: b.totalAmount, currency: b.currency, startsAt: b.startsAt, createdAt: b.createdAt,
    })),
  });
}
