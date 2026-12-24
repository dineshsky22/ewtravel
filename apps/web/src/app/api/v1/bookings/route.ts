// The signed-in customer's bookings, newest first, for the apps' trips screen.
// countryCode is where the trip goes, so the app can open the right SOS numbers.
import { eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { bookingItems, products } from "@/db/schema";
import { apiError, apiOk, bearerToken } from "@/lib/api/http";
import { findAirport } from "@/lib/airports";
import { userForSessionToken } from "@/lib/auth/service";
import { listCustomerBookings } from "@/lib/bookings/service";
import { countryCodeOf } from "@/lib/countries";
import { isFlightSnapshot } from "@/lib/flights/booking";
import { isHotelSnapshot } from "@/lib/hotels/booking";

export const dynamic = "force-dynamic";

async function tripCountries(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const items = await getDb().select({ bookingId: bookingItems.bookingId, snapshot: bookingItems.snapshot, details: products.details })
    .from(bookingItems).leftJoin(products, eq(products.id, bookingItems.productId)).where(inArray(bookingItems.bookingId, ids));
  const found = new Map<string, string>();
  for (const i of items) {
    if (found.has(i.bookingId)) continue;
    const s = i.snapshot;
    const name = isHotelSnapshot(s) ? s.hotel.country
      : isFlightSnapshot(s) ? findAirport(s.slices[0]?.segments.at(-1)?.to ?? "")?.country
      : (i.details as { destination?: string } | null)?.destination;
    const code = countryCodeOf(name);
    if (code) found.set(i.bookingId, code);
  }
  return found;
}

export async function GET(request: Request) {
  const token = bearerToken(request);
  const user = token ? await userForSessionToken(token) : null;
  if (!user) return apiError(401, "unauthorized", "Sign in again.");
  if (user.kind !== "customer") return apiError(403, "customers_only", "Staff use the admin instead.");
  const rows = await listCustomerBookings(user.id);
  const countries = await tripCountries(rows.map((b) => b.id));
  return apiOk({
    bookings: rows.map((b) => ({
      reference: b.reference, status: b.status, paymentStatus: b.paymentStatus, title: b.title,
      totalAmount: b.totalAmount, currency: b.currency, startsAt: b.startsAt, createdAt: b.createdAt, countryCode: countries.get(b.id) ?? null,
    })),
  });
}
