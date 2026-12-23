// One hotel: details, map and the rooms for this search. Prices are asked for again, so they are current.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { HotelMap } from "@/components/hotels/hotel-map";
import { Stars } from "@/components/hotels/hotel-parts";
import { RoomPicker } from "@/components/hotels/room-picker";
import { getHotelProvider, toHotelSearch } from "@/lib/hotels";
import { AMENITIES } from "@/lib/hotels/types";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { checkSearch, describeSearch, type Params } from "@/lib/search";

export const metadata: Metadata = { title: "Hotel | EW Travel", robots: { index: false } };

export default async function HotelPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const raw: Params = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const locale = await getLocale();
  const t = makeT(locale);
  const { values, errors } = checkSearch("hotels", raw, undefined, t);
  const query = new URLSearchParams(values as Record<string, string>).toString();
  if (Object.keys(errors).length) redirect(`/search/hotels?${query}`);
  const provider = getHotelProvider();
  const search = toHotelSearch(values);
  const result = provider ? await provider.getHotel(search, id) : null;
  if (!result) notFound();
  const h = result.hotel;
  return (
    <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
      <p><Link href={`/search/hotels?${query}`} className="text-sm text-sky-800 underline">← {t("Back to hotels")}</Link></p>
      <h1 className="mt-3 text-2xl font-semibold">{h.name}</h1>
      <p className="mt-1 text-slate-600"><Stars n={h.stars} /> · {h.address}</p>
      <p className="mt-1 text-sm"><span className="rounded bg-sky-800 px-1.5 py-0.5 font-semibold text-white">{h.rating.toFixed(1)}</span> <span className="text-slate-600">{t("{n} reviews", { n: h.reviews })}</span></p>
      <p className="mt-2 text-slate-600">{describeSearch("hotels", values, t, locale)}</p>
      {provider?.testData ? (
        <p className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"><strong>{t("Test hotels.")}</strong> {t("These hotels and prices are examples while we connect our hotel supplier.")}</p>
      ) : null}
      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_22rem]">
        <section>
          <p>{h.description}</p>
          <h2 className="mt-4 font-semibold">{t("Facilities")}</h2>
          <ul className="mt-2 flex flex-wrap gap-2 text-sm">{h.amenities.map((a) => <li key={a} className="rounded bg-slate-100 px-2 py-1">{t(AMENITIES[a])}</li>)}</ul>
          <p className="mt-4 text-sm text-slate-600">{t("Check-in from {in}, check-out by {out}.", { in: h.checkInFrom, out: h.checkOutBy })} {t("Children under 2 stay free in a cot.")}</p>
          <p className="mt-1 text-sm text-slate-600">
            {t("Prices include")} {h.taxes.lines.map((l) => `${l.name} ${l.percent}%`).join(", ")}.{h.taxes.atHotel ? ` ${h.taxes.atHotel.note}` : ""}
          </p>
        </section>
        <HotelMap pins={[{ id: h.id, lat: h.lat, lon: h.lon, label: h.name, title: h.name }]} height={240} />
      </div>
      <h2 className="mt-10 text-xl font-semibold">{t("Choose your rooms")}</h2>
      <div className="mt-4">
        <RoomPicker result={result} requests={search.rooms} hidden={values as Record<string, string>} locale={locale} />
      </div>
    </main>
  );
}
