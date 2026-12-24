// A hotel item on a booking, for the customer's page and the admin. No hooks, so server pages can use it.
import { FULFILMENT_STATUS } from "@/lib/bookings/labels";
import type { HotelSnapshot } from "@/lib/hotels/booking";
import { formatMoney } from "@/lib/money";

const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const PAY = { full: "Paid online in full", deposit: "Deposit online, balance before the stay", hotel: "Paid at the hotel" } as const;

export function BookedHotel({ s, status, confirmation, currency, staff }: { s: HotelSnapshot; status: string; confirmation: string | null; currency: string; staff?: boolean }) {
  return (
    <section className="rounded-xl border border-slate-200 p-5" data-hotel>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{s.hotel.name} <span className="text-amber-500" aria-label={`${s.hotel.stars} stars`}>{"★".repeat(s.hotel.stars)}</span></h2>
          <p className="text-sm text-slate-600">{s.hotel.address}</p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium">{FULFILMENT_STATUS[status as keyof typeof FULFILMENT_STATUS] ?? status}</span>
      </div>
      {s.testData ? <p className="mt-2 text-sm text-amber-800">Test hotel: not valid for a stay.</p> : null}
      <dl className="mt-4 grid grid-cols-[9rem_1fr] gap-y-1.5 text-sm">
        <dt className="text-slate-500">Check-in</dt><dd>{day(s.checkin)}, from {s.hotel.checkInFrom}</dd>
        <dt className="text-slate-500">Check-out</dt><dd>{day(s.checkout)}, by {s.hotel.checkOutBy}</dd>
        <dt className="text-slate-500">Nights</dt><dd>{s.nights}</dd>
        {confirmation ? <><dt className="text-slate-500">Hotel confirmation</dt><dd className="font-semibold" data-confirmation>{confirmation}</dd></> : null}
        <dt className="text-slate-500">Payment</dt><dd>{PAY[s.payChoice]}</dd>
        {s.specialRequests ? <><dt className="text-slate-500">Requests</dt><dd className="whitespace-pre-line">{s.specialRequests}</dd></> : null}
      </dl>
      <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-100 text-sm">
        {s.rooms.map((r, i) => (
          <li key={i} className="flex flex-wrap justify-between gap-2 px-3 py-2">
            <span>
              <strong>Room {i + 1}: {r.name}</strong> · {r.board === "breakfast" ? "Breakfast included" : "Room only"}
              <span className="block text-slate-600">{r.leadGuest} · {r.adults} adult{r.adults > 1 ? "s" : ""}{r.childAges.length ? `, children aged ${r.childAges.join(", ")}` : ""}</span>
            </span>
            <span className="tabular-nums">{formatMoney(r.price.total, currency)}</span>
          </li>
        ))}
      </ul>
      {s.atHotel ? <p className="mt-2 text-sm text-slate-600">Foreign guests pay {formatMoney(s.atHotel, currency)} tourism tax at the hotel.</p> : null}
      <p className="mt-3 text-sm"><strong>Cancellation:</strong> {s.cancellationPolicy}</p>
      {staff ? <p className="mt-2 text-sm text-slate-600">Supplier commission: {formatMoney(s.commission, currency)} ({s.commissionPercent}% of the room price)</p> : null}
    </section>
  );
}
