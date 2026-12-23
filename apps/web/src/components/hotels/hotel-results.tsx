"use client";
// Hotel results with filters, sort and a map. Each hotel shows the full price of the stay for every room the
// guests asked for, taxes included, using the cheapest rooms that fit each group.
import Link from "next/link";
import { useMemo, useState } from "react";
import { cheapestStay, stayTotal, type StayChoice } from "@/lib/hotels/pricing";
import { AMENITIES, type Amenity, type HotelResult } from "@/lib/hotels/types";
import { makeT, type Locale, type T } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import type { RoomRequest } from "@/lib/search";
import { HotelMap } from "./hotel-map";
import { Stars } from "./hotel-parts";

const SORTS = { recommended: "Recommended", price: "Lowest price", stars: "Most stars", rating: "Best reviewed", distance: "Closest to the centre" } as const;
type Sort = keyof typeof SORTS;
type Filters = { maxPrice: number | null; stars: number[]; minRating: number; freeCancel: boolean; breakfast: boolean; amenities: Amenity[]; areas: string[] };
const NONE: Filters = { maxPrice: null, stars: [], minRating: 0, freeCancel: false, breakfast: false, amenities: [], areas: [] };

type Row = { r: HotelResult; stay: StayChoice[]; total: number; atHotel: number };

export function HotelResults({ results, requests, nights, query, locale }: { results: HotelResult[]; requests: RoomRequest[]; nights: number; query: string; locale: Locale }) {
  const t = makeT(locale);
  const [sort, setSort] = useState<Sort>("recommended");
  const [f, setF] = useState<Filters>(NONE);
  const [view, setView] = useState<"list" | "map">("list");
  const [active, setActive] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const set = (patch: Partial<Filters>) => setF((x) => ({ ...x, ...patch }));

  // Rooms the filters allow, then the cheapest stay from those rooms.
  const priced = (filters: Filters): Row[] => results.flatMap((r) => {
    const rooms = r.rooms.filter((o) => (!filters.freeCancel || o.refundable) && (!filters.breakfast || o.board === "breakfast"));
    const stay = cheapestStay({ ...r, rooms }, requests);
    return stay ? [{ r, stay, ...stayTotal(stay) }] : [];
  });
  const all = useMemo(() => priced(NONE), [results]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => {
    const list = priced(f).filter(({ r, total }) =>
      (f.maxPrice === null || total <= f.maxPrice) && (!f.stars.length || f.stars.includes(r.hotel.stars)) && r.hotel.rating >= f.minRating
      && f.amenities.every((a) => r.hotel.amenities.includes(a)) && (!f.areas.length || f.areas.includes(r.hotel.area)));
    const min = Math.min(...list.map((x) => x.total));
    const score = (x: Row) => x.r.hotel.rating * 0.6 + x.r.hotel.stars * 0.4 - (x.total / min) * 1.2 - x.r.hotel.distanceKm * 0.05;
    const key: Record<Sort, (x: Row) => number> = {
      recommended: (x) => -score(x), price: (x) => x.total, stars: (x) => -x.r.hotel.stars, rating: (x) => -x.r.hotel.rating, distance: (x) => x.r.hotel.distanceKm,
    };
    return list.sort((a, b) => key[sort](a) - key[sort](b) || a.total - b.total);
  }, [f, sort, results]); // eslint-disable-line react-hooks/exhaustive-deps

  const noFit = results.length - all.length;
  const guests = requests.reduce((s, q) => s + q.adults + q.children, 0);
  const lowest = Math.min(...all.map((x) => x.total));
  const highest = Math.max(...all.map((x) => x.total));
  const step = 5000;
  const ceil = lowest + Math.ceil((highest - lowest) / step) * step;
  const areas = [...new Set(all.map((x) => x.r.hotel.area))].sort();
  const active_ = f !== NONE && JSON.stringify(f) !== JSON.stringify(NONE);
  const toggle = <K extends "stars" | "amenities" | "areas">(k: K, v: Filters[K][number]) =>
    set({ [k]: (f[k] as unknown[]).includes(v) ? (f[k] as unknown[]).filter((x) => x !== v) : [...f[k], v] } as Partial<Filters>);

  if (!results.length) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center">
        <p className="font-medium">{t("No hotels found for this destination.")}</p>
        <p className="mt-2 text-slate-600">{t("Try a city name, for example Kuala Lumpur, Penang or Bangkok.")}</p>
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[16rem_1fr]">
      <div>
        <button type="button" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} aria-controls="hotel-filters"
          className="w-full rounded-md border border-slate-300 px-4 py-2 text-sm font-medium lg:hidden">
          {showFilters ? t("Hide filters") : t("Show filters")}{active_ ? ` (${t("on")})` : ""}
        </button>
        <form id="hotel-filters" aria-label={t("Filter hotels")} onSubmit={(e) => e.preventDefault()} className={`${showFilters ? "block" : "hidden"} mt-4 space-y-6 text-sm lg:mt-0 lg:block`}>
          {ceil > lowest ? (
            <div>
              <label htmlFor="hotel-max-price" className="mb-2 block font-semibold">{t("Total price up to")}</label>
              <input id="hotel-max-price" type="range" min={lowest} max={ceil} step={step} value={f.maxPrice ?? ceil}
                aria-valuetext={formatMoney(f.maxPrice ?? ceil)} onChange={(e) => { const v = Number(e.target.value); set({ maxPrice: v >= ceil ? null : v }); }} className="w-full accent-sky-700" />
              <p className="text-slate-600">{formatMoney(f.maxPrice ?? ceil)}</p>
            </div>
          ) : null}
          <fieldset>
            <legend className="mb-2 font-semibold">{t("Rates")}</legend>
            <label className="flex items-center gap-2 py-1"><input type="checkbox" checked={f.freeCancel} onChange={(e) => set({ freeCancel: e.target.checked })} className="accent-sky-700" />{t("Free cancellation")}</label>
            <label className="flex items-center gap-2 py-1"><input type="checkbox" checked={f.breakfast} onChange={(e) => set({ breakfast: e.target.checked })} className="accent-sky-700" />{t("Breakfast included")}</label>
          </fieldset>
          <fieldset>
            <legend className="mb-2 font-semibold">{t("Stars")}</legend>
            <div className="flex flex-wrap gap-1">
              {[5, 4, 3, 2].map((s) => (
                <label key={s} className={`cursor-pointer rounded-md border px-2 py-1 has-focus-visible:ring-2 has-focus-visible:ring-sky-700 ${f.stars.includes(s) ? "border-sky-700 bg-sky-50" : "border-slate-300"}`}>
                  <input type="checkbox" className="sr-only" checked={f.stars.includes(s)} onChange={() => toggle("stars", s)} />{s}★
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 font-semibold">{t("Guest score")}</legend>
            {[0, 7, 8, 9].map((m) => (
              <label key={m} className="flex items-center gap-2 py-1">
                <input type="radio" name="rating" checked={f.minRating === m} onChange={() => set({ minRating: m })} className="accent-sky-700" />
                {m ? t("{n}+", { n: m }) : t("Any score")}
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend className="mb-2 font-semibold">{t("Facilities")}</legend>
            {(["pool", "parking", "gym", "spa", "shuttle", "beach"] as const).filter((a) => all.some((x) => x.r.hotel.amenities.includes(a))).map((a) => (
              <label key={a} className="flex items-center gap-2 py-1"><input type="checkbox" checked={f.amenities.includes(a)} onChange={() => toggle("amenities", a)} className="accent-sky-700" />{t(AMENITIES[a])}</label>
            ))}
          </fieldset>
          {areas.length > 1 ? (
            <fieldset>
              <legend className="mb-2 font-semibold">{t("Area")}</legend>
              {areas.map((a) => (
                <label key={a} className="flex items-center gap-2 py-1"><input type="checkbox" checked={f.areas.includes(a)} onChange={() => toggle("areas", a)} className="accent-sky-700" />{a}</label>
              ))}
            </fieldset>
          ) : null}
          {active_ ? <button type="button" onClick={() => setF(NONE)} className="text-sky-800 underline">{t("Clear filters")}</button> : null}
        </form>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <p aria-live="polite" className="text-slate-600">
            {t("Showing {shown} of {all} hotels", { shown: rows.length, all: all.length })}
            {" · "}{t("Prices are for {nights} nights, {rooms} rooms and {guests} guests, taxes included.", { nights, rooms: requests.length, guests })}
          </p>
          <div className="flex items-center gap-3">
            <div role="group" aria-label={t("View")} className="flex overflow-hidden rounded-md border border-slate-300">
              {(["list", "map"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className="px-3 py-1.5 aria-pressed:bg-sky-800 aria-pressed:text-white">{v === "list" ? t("List") : t("Map")}</button>
              ))}
            </div>
            <label className="flex items-center gap-2">
              {t("Sort by")}
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 rounded-md border border-slate-300 px-2">
                {(Object.keys(SORTS) as Sort[]).map((s) => <option key={s} value={s}>{t(SORTS[s])}</option>)}
              </select>
            </label>
          </div>
        </div>
        {noFit ? <p className="mt-2 text-sm text-slate-600">{t(noFit === 1 ? "1 more hotel has no rooms that fit your group on these dates." : "{n} more hotels have no rooms that fit your group on these dates.", { n: noFit })}</p> : null}

        {view === "map" ? (
          <div className="mt-4">
            <HotelMap pins={rows.map((x) => ({ id: x.r.hotel.id, lat: x.r.hotel.lat, lon: x.r.hotel.lon, label: formatMoney(x.total).replace(/\.\d\d$/, ""), title: x.r.hotel.name }))}
              active={active} onSelect={setActive} height={480} />
            {active ? (() => {
              const x = rows.find((y) => y.r.hotel.id === active);
              return x ? <ul className="mt-4"><HotelCard row={x} query={query} nights={nights} requests={requests} t={t} /></ul> : null;
            })() : <p className="mt-2 text-sm text-slate-600">{t("Choose a price on the map to see the hotel.")}</p>}
          </div>
        ) : rows.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <p className="font-medium">{t("No hotels match these filters.")}</p>
            <button type="button" onClick={() => setF(NONE)} className="mt-2 text-sky-800 underline">{t("Clear filters")}</button>
          </div>
        ) : (
          <ul className="mt-4 space-y-4" data-hotels>
            {rows.map((x) => <HotelCard key={x.r.hotel.id} row={x} query={query} nights={nights} requests={requests} t={t} />)}
          </ul>
        )}
      </div>
    </div>
  );
}

function HotelCard({ row, query, nights, requests, t }: { row: Row; query: string; nights: number; requests: RoomRequest[]; t: T }) {
  const h = row.r.hotel;
  const names = [...new Set(row.stay.map((c) => c.option.name))];
  const refundable = row.stay.every((c) => c.option.refundable);
  const breakfast = row.stay.every((c) => c.option.board === "breakfast");
  return (
    <li className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_auto]">
      <div>
        <h3 className="text-lg font-semibold"><Link href={`/hotels/${h.id}?${query}`} className="hover:underline">{h.name}</Link></h3>
        <p className="text-sm text-slate-600"><Stars n={h.stars} /> · {h.area} · {t("{km} km from the centre", { km: h.distanceKm })}</p>
        <p className="mt-1 text-sm"><span className="rounded bg-sky-800 px-1.5 py-0.5 font-semibold text-white">{h.rating.toFixed(1)}</span> <span className="text-slate-600">{t("{n} reviews", { n: h.reviews })}</span></p>
        <p className="mt-2 text-sm text-slate-700">{names.join(", ")}{requests.length > 1 ? ` · ${t("{n} rooms", { n: requests.length })}` : ""}</p>
        <p className="mt-1 flex flex-wrap gap-x-3 text-sm">
          {refundable ? <span className="text-emerald-700">✓ {t("Free cancellation")}</span> : <span className="text-slate-500">{t("Non-refundable")}</span>}
          {breakfast ? <span className="text-emerald-700">✓ {t("Breakfast included")}</span> : null}
        </p>
        <p className="mt-2 flex flex-wrap gap-1 text-xs text-slate-600">
          {h.amenities.filter((a) => a !== "wifi").slice(0, 5).map((a) => <span key={a} className="rounded bg-slate-100 px-2 py-0.5">{t(AMENITIES[a])}</span>)}
        </p>
      </div>
      <div className="flex flex-row items-end justify-between gap-3 border-t border-slate-100 pt-3 sm:flex-col sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4 sm:text-right">
        <div>
          <p className="text-xs text-slate-500">{t("{nights} nights, total", { nights })}</p>
          <p className="text-2xl font-bold tabular-nums" data-total>{formatMoney(row.total)}</p>
          <p className="text-xs text-slate-500">{t("Taxes and charges included")}</p>
          {row.atHotel ? <p className="text-xs text-slate-500">{t("+ {amount} tourism tax at the hotel for foreign guests", { amount: formatMoney(row.atHotel) })}</p> : null}
        </div>
        <Link href={`/hotels/${h.id}?${query}`} className="rounded-md bg-orange-600 px-4 py-2 font-semibold text-white hover:bg-orange-700">{t("See rooms")}</Link>
      </div>
    </li>
  );
}
