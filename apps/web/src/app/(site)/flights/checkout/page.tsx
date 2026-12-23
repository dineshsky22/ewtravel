// Traveller details for the chosen fare. The customer must be logged in, so the booking lands in My Bookings.
import type { Metadata } from "next";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { FlightCheckoutForm } from "@/components/flights/checkout-form";
import { FareRules, SliceLine, sliceLabel, TestDataNote } from "@/components/flights/flight-parts";
import { requireUser } from "@/lib/auth/current";
import { COUNTRIES } from "@/lib/countries";
import { getFlightProvider, toFlightSearch } from "@/lib/flights";
import { needsPassport, passengerTypes } from "@/lib/flights/booking";
import { englishT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { checkSearch, describeSearch, type Params } from "@/lib/search";

export const metadata: Metadata = { title: "Traveller details | EW Travel", robots: { index: false } };

export default async function FlightCheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw: Params = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const here = `/flights/checkout?${new URLSearchParams(raw as Record<string, string>)}`;
  const user = await requireUser(here);
  const t = englishT;
  const { values, errors } = checkSearch("flights", raw);
  const back = `/search/flights?${new URLSearchParams(values as Record<string, string>)}`;
  const provider = getFlightProvider();
  const offer = provider && !Object.keys(errors).length && raw.offer ? await provider.getOffer(toFlightSearch(values), raw.offer) : null;
  const fare = offer?.fares.find((f) => f.code === raw.fare);

  if (!provider || !offer || !fare) {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold">This fare is no longer available</h1>
        <p className="mt-2 text-slate-600">Seats and prices change quickly. Please choose again from the latest results.</p>
        <Link href={back} className="mt-6 inline-block rounded-md bg-sky-800 px-4 py-2 font-semibold text-white hover:bg-sky-900">See flights again</Link>
      </main>
    );
  }
  if (user.kind !== "customer") {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold">Staff accounts cannot book here</h1>
        <p className="mt-2 text-slate-600">Send this fare to the customer from the fare page, and they book it from the link.</p>
      </main>
    );
  }

  const seen = Number(raw.seen);
  const hidden = { ...Object.fromEntries(Object.entries(values).map(([k, v]) => [`s.${k}`, v ?? ""])), offer: offer.id, fare: fare.code };
  return (
    <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
      <p><Link href={`/flights/fare?${new URLSearchParams({ ...(values as Record<string, string>), offer: offer.id, fare: fare.code })}`} className="text-sm text-sky-800 underline">← Back to the fare</Link></p>
      <h1 className="mt-3 text-2xl font-semibold">Traveller details</h1>
      <p className="mt-1 text-slate-600">{describeSearch("flights", values)}</p>
      {provider.testData ? <div className="mt-4"><TestDataNote t={t} /></div> : null}
      {Number.isSafeInteger(seen) && seen > 0 && seen !== fare.total ? (
        <p role="alert" className="mt-4 rounded-md border border-orange-300 bg-orange-50 px-3 py-2 text-sm text-orange-900">
          The price has changed since you searched: it was {formatMoney(seen, fare.currency)}, it is now {formatMoney(fare.total, fare.currency)}.
        </p>
      ) : null}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <FlightCheckoutForm
          hidden={hidden}
          types={passengerTypes(values)}
          extras={provider.extras(offer, fare)}
          fareTotal={fare.total}
          currency={fare.currency}
          needsPassport={needsPassport(offer.slices)}
          countries={COUNTRIES}
          contact={{ name: user.fullName, email: user.email, phone: user.phone ?? "" }}
          submissionKey={randomUUID()}
        />
        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold">{offer.owner.name}</h2>
            <div className="mt-3 space-y-4">
              {offer.slices.map((s, i) => <SliceLine key={i} slice={s} label={sliceLabel(values.trip ?? "return", i, t)} t={t} />)}
            </div>
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold">{fare.name}</h2>
            <div className="mt-3"><FareRules fare={fare} t={t} /></div>
          </section>
        </aside>
      </div>
    </main>
  );
}
