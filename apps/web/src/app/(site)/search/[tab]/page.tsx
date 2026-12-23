import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SearchPanel } from "@/components/search/search-panel";
import { FlightResults } from "@/components/flights/flight-results";
import { TestDataNote } from "@/components/flights/flight-parts";
import { HotelResults } from "@/components/hotels/hotel-results";
import { getFlightProvider, toFlightSearch } from "@/lib/flights";
import { getHotelProvider, toHotelSearch } from "@/lib/hotels";
import { makeT, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { checkSearch, describeSearch, isSearchTab, SEARCH_TABS, todayMY, type Params } from "@/lib/search";

export const metadata: Metadata = { title: "Search | EW Travel", robots: { index: false } };

export default async function SearchPage({ params, searchParams }: {
  params: Promise<{ tab: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { tab } = await params;
  if (!isSearchTab(tab)) notFound();
  const raw: Params = Object.fromEntries(
    Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
  const today = todayMY();
  const locale = await getLocale();
  const t = makeT(locale);
  const { values, errors } = checkSearch(tab, raw, today, t);
  const ok = Object.keys(errors).length === 0;
  const label = SEARCH_TABS.find((s) => s.key === tab)!.label;

  return (
    <main id="main" className="flex-1">
      <section className="bg-sky-900">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <SearchPanel today={today} locale={locale} initialTab={tab} initialValues={ok ? values : { ...raw, ...pick(values, raw) }} initialErrors={errors} />
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {ok ? (
          <>
            <h1 className="text-2xl font-semibold">{t(label)}</h1>
            <p className="mt-1 text-slate-600">{describeSearch(tab, values, t, locale)}</p>
            {tab === "flights" ? await flightResults(values, locale) : tab === "hotels" ? await hotelResults(values, locale) : (
            /* Results come from the supplier connections, which are built in their own tasks. */
            <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center">
              <p className="font-medium">{t("Live results are coming soon.")}</p>
              <p className="mt-2 text-slate-600">
                {t("We are connecting our suppliers. Create an account to be ready to book.")}{" "}
                <Link href="/signup" className="text-sky-800 underline">{t("Create an account")}</Link>
              </p>
            </div>
            )}
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">{t("Check your search")}</h1>
            <p className="mt-1 text-slate-600">{t("Some details need fixing. They are marked in the form above.")}</p>
          </>
        )}
      </section>
    </main>
  );
}

/** Flight results from the supplier, or a note when there is no supplier or it does not answer. */
async function flightResults(values: Params, locale: Locale) {
  const t = makeT(locale);
  const provider = getFlightProvider();
  if (!provider) return <Notice title={t("Live results are coming soon.")} text={t("We are connecting our suppliers. Create an account to be ready to book.")} link={t("Create an account")} />;
  const search = toFlightSearch(values);
  try {
    const offers = await provider.search(search);
    return (
      <>
        {provider.testData ? <div className="mt-4"><TestDataNote t={t} /></div> : null}
        <FlightResults offers={offers} query={new URLSearchParams(values as Record<string, string>).toString()} passengers={search.passengers} trip={values.trip ?? "return"} locale={locale} />
      </>
    );
  } catch (error) {
    console.error("Flight search failed", error);
    return <Notice title={t("We could not load flights just now.")} text={t("Please try again in a minute.")} />;
  }
}

async function hotelResults(values: Params, locale: Locale) {
  const t = makeT(locale);
  const provider = getHotelProvider();
  if (!provider) return <Notice title={t("Live results are coming soon.")} text={t("We are connecting our suppliers. Create an account to be ready to book.")} link={t("Create an account")} />;
  const search = toHotelSearch(values);
  try {
    const results = await provider.search(search);
    return (
      <>
        {provider.testData ? <p className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"><strong>{t("Test hotels.")}</strong> {t("These hotels and prices are examples while we connect our hotel supplier.")}</p> : null}
        <HotelResults results={results} requests={search.rooms} nights={search.nights} query={new URLSearchParams(values as Record<string, string>).toString()} locale={locale} />
      </>
    );
  } catch (error) {
    console.error("Hotel search failed", error);
    return <Notice title={t("We could not load hotels just now.")} text={t("Please try again in a minute.")} />;
  }
}

function Notice({ title, text, link }: { title: string; text: string; link?: string }) {
  return (
    <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center">
      <p className="font-medium">{title}</p>
      <p className="mt-2 text-slate-600">
        {text}{link ? <>{" "}<Link href="/signup" className="text-sky-800 underline">{link}</Link></> : null}
      </p>
    </div>
  );
}

/** Keeps what the visitor typed in text boxes, so a mistake does not clear the form. */
function pick(values: Params, raw: Params): Params {
  return Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== "" || raw[k] === undefined));
}
