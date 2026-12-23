// The chosen fare. The supplier is asked again for this offer, so the price here is current, and a change since
// the results page is said plainly. Traveller details and payment follow from here (Flights 2).
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FareRules, SliceDetails, sliceLabel, TestDataNote } from "@/components/flights/flight-parts";
import { QuoteForm } from "@/components/flights/quote-form";
import { getCurrentUser } from "@/lib/auth/current";
import { getFlightProvider, toFlightSearch } from "@/lib/flights";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { formatMoney } from "@/lib/money";
import { CABINS, checkSearch, describeSearch, type Params } from "@/lib/search";

export const metadata: Metadata = { title: "Your flight | EW Travel", robots: { index: false } };

const PASSENGER = { adult: ["adult", "adults"], child: ["child", "children"], infant: ["infant", "infants"] } as const;

export default async function FarePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw: Params = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const locale = await getLocale();
  const t = makeT(locale);
  const { values, errors } = checkSearch("flights", raw, undefined, t);
  const back = `/search/flights?${new URLSearchParams(values as Record<string, string>)}`;
  if (Object.keys(errors).length) redirect(back);

  const provider = getFlightProvider();
  const search = toFlightSearch(values);
  const offer = provider && raw.offer ? await provider.getOffer(search, raw.offer).catch((error: unknown) => {
    console.error("Flight offer check failed", error);
    return null;
  }) : null;
  const fare = offer?.fares.find((f) => f.code === raw.fare);
  const seen = Number(raw.seen);

  if (!offer || !fare) {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold">{t("This fare is no longer available")}</h1>
        <p className="mt-2 text-slate-600">{t("Seats and prices change quickly. Please choose again from the latest results.")}</p>
        <Link href={back} className="mt-6 inline-block rounded-md bg-sky-800 px-4 py-2 font-semibold text-white hover:bg-sky-900">{t("See flights again")}</Link>
      </main>
    );
  }

  const staff = (await getCurrentUser())?.permissions.has("bookings.manage") ?? false;
  const changed = Number.isSafeInteger(seen) && seen > 0 && seen !== fare.total;
  const legs = offer.slices;
  return (
    <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
      <p><Link href={back} className="text-sm text-sky-800 underline">← {t("Back to flights")}</Link></p>
      <h1 className="mt-3 text-2xl font-semibold">{t("Your flight")}</h1>
      <p className="mt-1 text-slate-600">{describeSearch("flights", values, t, locale)}</p>
      {provider?.testData ? <div className="mt-4"><TestDataNote t={t} /></div> : null}
      {changed ? (
        <p role="alert" className="mt-4 rounded-md border border-orange-300 bg-orange-50 px-3 py-2 text-sm text-orange-900">
          {t("The price has changed since you searched: it was {old}, it is now {new}.", { old: formatMoney(seen, fare.currency), new: formatMoney(fare.total, fare.currency) })}
        </p>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="flights-h" className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 id="flights-h" className="flex items-center gap-2 text-lg font-semibold">
            <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-sky-900 text-[11px] font-bold text-white">{offer.owner.code}</span>
            {offer.owner.name}
          </h2>
          <div className="mt-4 space-y-6">
            {legs.map((s, i) => <SliceDetails key={i} slice={s} label={sliceLabel(values.trip ?? "return", i, t)} t={t} locale={locale} />)}
          </div>
          <p className="mt-6 text-xs text-slate-500">{t("Times are local to each airport.")}</p>
        </section>

        <aside className="space-y-4">
          <section aria-labelledby="fare-h" className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 id="fare-h" className="text-lg font-semibold">{fare.name}</h2>
            <p className="text-sm text-slate-500">{t(CABINS[fare.cabin])}</p>
            <div className="mt-3"><FareRules fare={fare} t={t} /></div>
            <p className="mt-3 text-xs text-slate-500">{t("Each traveller gets these. Fees are per traveller, per change.")}</p>
          </section>

          <section aria-labelledby="price-h" className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 id="price-h" className="text-lg font-semibold">{t("Price")}</h2>
            <table className="mt-3 w-full text-sm">
              <tbody>
                {fare.prices.map((p) => (
                  <tr key={p.type} className="align-top">
                    <th scope="row" className="py-1 pr-2 text-left font-normal">
                      {p.count} {t(p.count === 1 ? PASSENGER[p.type][0] : PASSENGER[p.type][1])}
                      <span className="block text-xs text-slate-500">
                        {t("Fare {base} + taxes {taxes} each", { base: formatMoney(p.base, fare.currency), taxes: formatMoney(p.taxes, fare.currency) })}
                      </span>
                    </th>
                    <td className="whitespace-nowrap py-1 pl-2 text-right tabular-nums">{formatMoney(p.count * (p.base + p.taxes), fare.currency)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 text-base font-bold">
                  <th scope="row" className="pt-2 text-left">{t("Total")}</th>
                  <td className="whitespace-nowrap pt-2 pl-2 text-right tabular-nums">{formatMoney(fare.total, fare.currency)}</td>
                </tr>
              </tfoot>
            </table>
            <p className="mt-1 text-xs text-slate-500">{t("Taxes and airport charges included.")}</p>
          </section>

          <section className="rounded-xl border border-sky-200 bg-sky-50 p-5 text-sm">
            <h2 className="font-semibold">{t("Next: traveller details and payment")}</h2>
            <p className="mt-1 text-slate-700">{t("Enter the travellers as on their passports, then pay. The airline issues your e-ticket after payment.")}</p>
            <Link
              href={`/flights/checkout?${new URLSearchParams({ ...(values as Record<string, string>), offer: offer.id, fare: fare.code, seen: String(fare.total) })}`}
              className="mt-3 block rounded-md bg-orange-600 px-4 py-2 text-center font-semibold text-white hover:bg-orange-700"
            >
              {t("Continue")}
            </Link>
          </section>
          {staff ? (
            <section className="rounded-xl border border-slate-200 bg-white p-5 text-sm">
              <h2 className="font-semibold">Send this fare to a customer</h2>
              <p className="mt-1 text-slate-600">Staff only. The customer gets this page by email and books it themselves.</p>
              <div className="mt-3"><QuoteForm link={`/flights/fare?${new URLSearchParams({ ...(values as Record<string, string>), offer: offer.id, fare: fare.code, seen: String(fare.total) })}`} /></div>
            </section>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
