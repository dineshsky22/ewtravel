// A booked flight on the customer's and the staff booking pages.
import { FULFILMENT_STATUS } from "@/lib/bookings/labels";
import type { FlightSnapshot } from "@/lib/flights/booking";
import { englishT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { FareRules, SliceDetails, sliceLabel, TestDataNote } from "./flight-parts";

type Traveller = { id: string; fullName: string; type: string | null; dateOfBirth: string | null; ticketNumber: string | null };

export function BookedFlight({ s, status, pnr, travellers, currency, paid, passports, children }: {
  s: FlightSnapshot;
  status: keyof typeof FULFILMENT_STATUS;
  pnr: string | null;
  travellers: Traveller[];
  currency: string;
  /** True once money was taken, to say the tickets are on their way. */
  paid: boolean;
  /** Staff only: the masked passport number of each traveller. */
  passports?: Record<string, string>;
  children?: React.ReactNode;
}) {
  const t = englishT;
  const note = status === "issued" ? null
    : status === "requested" ? (pnr ? `The airline is holding your seats (reference ${pnr}) and has not issued the tickets yet. We email you the e-ticket as soon as it does.` : "We are booking your seats with the airline.")
    : status === "failed" ? "The airline could not book these seats. Our team will contact you about another flight or a refund."
    : status === "pending" && paid ? "Payment received. We are booking your seats with the airline." : null;
  return (
    <section className="rounded-xl border border-slate-200 p-5">
      <h2 className="text-lg font-semibold">{s.owner.name} · {s.fare.name}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {FULFILMENT_STATUS[status]}{pnr ? ` · Airline reference (PNR) ${pnr}` : ""}
      </p>
      {s.testData ? <div className="mt-3"><TestDataNote t={t} /></div> : null}
      {note ? <p className="mt-3 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900">{note}</p> : null}
      <div className="mt-4 space-y-6">
        {s.slices.map((slice, i) => <SliceDetails key={i} slice={slice} label={sliceLabel(s.search.trip ?? "return", i, t)} t={t} locale="en" />)}
      </div>
      <h3 className="mt-6 font-semibold">Travellers</h3>
      <ul className="mt-2 divide-y divide-slate-100 text-sm">
        {travellers.map((p) => {
          const extras = s.extras.filter((x) => x.passengerId === p.id);
          return (
            <li key={p.id} className="py-2">
              <p className="flex flex-wrap justify-between gap-2">
                <span className="font-medium">{p.fullName} <span className="font-normal text-slate-500">({p.type ?? "adult"}{p.dateOfBirth ? `, born ${p.dateOfBirth}` : ""})</span></span>
                <span className="tabular-nums">{p.ticketNumber ? `Ticket ${p.ticketNumber}` : "No ticket yet"}</span>
              </p>
              {passports?.[p.id] ? <p className="text-slate-500">Passport {passports[p.id]}</p> : null}
              {extras.length ? <p className="text-slate-600">Extras: {extras.map((x) => `${x.name} (${formatMoney(x.amount, currency)})`).join(", ")}</p> : null}
            </li>
          );
        })}
      </ul>
      <h3 className="mt-6 font-semibold">Fare rules</h3>
      <div className="mt-2"><FareRules fare={s.fare} t={t} /></div>
      <p className="mt-2 text-xs text-slate-500">Change and refund fees are per traveller and are set by the airline. To change or cancel, send a request below.</p>
      {s.discount ? <p className="mt-3 text-sm">Promotion {s.promotionCode}: −{formatMoney(s.discount, currency)}</p> : null}
      {children}
    </section>
  );
}
