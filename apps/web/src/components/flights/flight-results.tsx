"use client";
// Flight results with sort, filters and a fare comparison for each flight. Everything here works on the offers
// the page already has, so changing a filter is instant and does not ask the supplier again.
import Link from "next/link";
import { useMemo, useState } from "react";
import { makeT, type Locale, type T } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { CABINS } from "@/lib/search";
import {
  applyFilters, cheapest, duration, faresFor, NO_FILTERS, SORTS, sortOffers, stops, TIMES, totalMinutes,
  type Filters, type Sort, type TimeOfDay,
} from "@/lib/flights/results";
import type { Offer, Passengers } from "@/lib/flights/types";
import { FareRules, SliceDetails, SliceLine, sliceLabel } from "./flight-parts";

type Props = { offers: Offer[]; query: string; passengers: Passengers; trip: string; locale: Locale };

export function FlightResults({ offers, query, passengers, trip, locale }: Props) {
  const t = makeT(locale);
  const [sort, setSort] = useState<Sort>("best");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  const shown = useMemo(() => sortOffers(applyFilters(offers, filters), sort, filters), [offers, filters, sort]);
  const travellers = passengers.adults + passengers.children + passengers.infants;
  const legCount = offers[0]?.slices.length ?? 0;

  // Limits and choices come from all results, so a filter never hides its own options.
  const prices = offers.map((o) => cheapest(o).total);
  const lowest = Math.min(...prices);
  const highest = Math.max(...prices);
  const step = 1000;
  // The slider starts at the lowest price, so its first position still shows the cheapest flight.
  const priceFloor = lowest;
  const priceCeil = lowest + Math.ceil((highest - lowest) / step) * step;
  const airlines = [...new Map(offers.map((o) => [o.owner.code, o.owner.name])).entries()]
    .map(([code, name]) => ({ code, name, from: Math.min(...offers.filter((o) => o.owner.code === code).map((o) => cheapest(o).total)) }))
    .sort((a, b) => a.from - b.from);
  const maxStopsFound = Math.max(...offers.flatMap((o) => o.slices.map(stops)));
  const stopFrom = (n: number) => {
    const fits = offers.filter((o) => o.slices.every((s) => stops(s) <= n));
    return fits.length ? Math.min(...fits.map((o) => cheapest(o).total)) : null;
  };
  const summary = (s: Sort) => {
    const top = sortOffers(applyFilters(offers, filters), s, filters)[0];
    return top ? `${formatMoney(faresFor(top, filters)[0]!.total)} · ${duration(totalMinutes(top))}` : "–";
  };
  const active = filters.maxStops !== null || filters.airlines.length > 0 || filters.times.some((x) => x.length) || filters.maxPrice !== null || filters.checkedBag;

  if (!offers.length) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center">
        <p className="font-medium">{t("No flights found for this search.")}</p>
        <p className="mt-2 text-slate-600">{t("Try other dates, a nearby airport or another cabin.")}</p>
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[16rem_1fr]">
      <div>
        <button
          type="button"
          onClick={() => setShowFilters(!showFilters)}
          aria-expanded={showFilters}
          aria-controls="flight-filters"
          className="w-full rounded-md border border-slate-300 px-4 py-2 text-sm font-medium lg:hidden"
        >
          {showFilters ? t("Hide filters") : t("Show filters")}{active ? ` (${t("on")})` : ""}
        </button>
        <form id="flight-filters" aria-label={t("Filter flights")} onSubmit={(e) => e.preventDefault()} className={`${showFilters ? "block" : "hidden"} mt-4 space-y-6 text-sm lg:mt-0 lg:block`}>
          <fieldset>
            <legend className="mb-2 font-semibold">{t("Stops")}</legend>
            {[null, 0, 1].filter((n) => n === null || n < maxStopsFound).map((n) => {
              const from = n === null ? lowest : stopFrom(n);
              return (
                <label key={String(n)} className="flex items-center justify-between gap-2 py-1">
                  <span className="flex items-center gap-2">
                    <input type="radio" name="stops" checked={filters.maxStops === n} onChange={() => set({ maxStops: n })} disabled={from === null} className="accent-sky-700" />
                    {n === null ? t("Any number of stops") : n === 0 ? t("Direct only") : t("1 stop at most")}
                  </span>
                  <span className="text-slate-500">{from === null ? "–" : formatMoney(from)}</span>
                </label>
              );
            })}
          </fieldset>
          <fieldset>
            <legend className="mb-2 font-semibold">{t("Airlines")}</legend>
            {airlines.map((a) => (
              <label key={a.code} className="flex items-center justify-between gap-2 py-1">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={filters.airlines.includes(a.code)}
                    onChange={(e) => set({ airlines: e.target.checked ? [...filters.airlines, a.code] : filters.airlines.filter((c) => c !== a.code) })}
                    className="accent-sky-700"
                  />
                  {a.name}
                </span>
                <span className="text-slate-500">{formatMoney(a.from)}</span>
              </label>
            ))}
          </fieldset>
          {Array.from({ length: legCount }, (_, i) => (
            <fieldset key={i}>
              <legend className="mb-2 font-semibold">{t("Departure time")}: {sliceLabel(trip, i, t)}</legend>
              <div className="grid grid-cols-2 gap-1">
                {(Object.keys(TIMES) as TimeOfDay[]).map((k) => {
                  const list = filters.times[i] ?? [];
                  const on = list.includes(k);
                  return (
                    <label key={k} className={`flex cursor-pointer flex-col rounded-md border px-2 py-1 has-focus-visible:ring-2 has-focus-visible:ring-sky-700 ${on ? "border-sky-700 bg-sky-50" : "border-slate-300"}`}>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        onChange={() => {
                          const times = Array.from({ length: legCount }, (_, j) => [...(filters.times[j] ?? [])]);
                          times[i] = on ? list.filter((x) => x !== k) : [...list, k];
                          set({ times });
                        }}
                      />
                      <span className="font-medium">{t(TIMES[k][0])}</span>
                      <span className="text-xs text-slate-500">{String(TIMES[k][1]).padStart(2, "0")}:00–{String(TIMES[k][2] % 24).padStart(2, "0")}:00</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
          {priceCeil > priceFloor ? (
            <div>
              <label htmlFor="flight-max-price" className="mb-2 block font-semibold">{t("Total price up to")}</label>
              <input
                id="flight-max-price"
                type="range"
                min={priceFloor}
                max={priceCeil}
                step={step}
                value={filters.maxPrice ?? priceCeil}
                aria-valuetext={formatMoney(filters.maxPrice ?? priceCeil)}
                onChange={(e) => { const v = Number(e.target.value); set({ maxPrice: v >= priceCeil ? null : v }); }}
                className="w-full accent-sky-700"
              />
              <p className="text-slate-600">{formatMoney(filters.maxPrice ?? priceCeil)}</p>
            </div>
          ) : null}
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={filters.checkedBag} onChange={(e) => set({ checkedBag: e.target.checked })} className="accent-sky-700" />
            {t("Checked bag included")}
          </label>
          {active ? (
            <button type="button" onClick={() => setFilters(NO_FILTERS)} className="text-sky-800 underline">{t("Clear filters")}</button>
          ) : null}
        </form>
      </div>

      <div>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label={t("Sort by")}>
          {(["best", "cheapest", "fastest"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={sort === s}
              onClick={() => setSort(s)}
              className="rounded-md border border-slate-300 px-3 py-2 text-left text-sm aria-pressed:border-sky-700 aria-pressed:bg-sky-50 aria-pressed:ring-1 aria-pressed:ring-sky-700"
            >
              <span className="block font-semibold">{t(SORTS[s])}</span>
              <span className="block text-xs text-slate-600">{summary(s)}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <p aria-live="polite" className="text-slate-600">
            {t("Showing {shown} of {all} flights", { shown: shown.length, all: offers.length })}
            {" · "}{t("Prices are for all {n} travellers, taxes included.", { n: travellers })}
          </p>
          <label className="flex items-center gap-2">
            {t("Sort by")}
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 rounded-md border border-slate-300 px-2">
              {(Object.keys(SORTS) as Sort[]).map((s) => <option key={s} value={s}>{t(SORTS[s])}</option>)}
            </select>
          </label>
        </div>

        {shown.length === 0 ? (
          <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-8 text-center">
            <p className="font-medium">{t("No flights match these filters.")}</p>
            <button type="button" onClick={() => setFilters(NO_FILTERS)} className="mt-2 text-sky-800 underline">{t("Clear filters")}</button>
          </div>
        ) : (
          <ul className="mt-4 space-y-4">
            {shown.map((o) => (
              <OfferCard key={o.id} offer={o} filters={filters} query={query} trip={trip} passengers={passengers} open={open === o.id} onToggle={() => setOpen(open === o.id ? null : o.id)} t={t} locale={locale} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function OfferCard({ offer, filters, query, trip, passengers, open, onToggle, t, locale }: {
  offer: Offer; filters: Filters; query: string; trip: string; passengers: Passengers; open: boolean; onToggle: () => void; t: T; locale: Locale;
}) {
  const fares = faresFor(offer, filters);
  const from = fares[0]!;
  const panel = `fares-${offer.id}`;
  const perAdult = (f: (typeof fares)[number]) => {
    const a = f.prices.find((p) => p.type === "adult");
    return a ? a.base + a.taxes : 0;
  };
  return (
    <li className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-sky-900 text-[11px] font-bold text-white">{offer.owner.code}</span>
            {offer.owner.name}
          </p>
          {offer.slices.map((s, i) => <SliceLine key={i} slice={s} label={sliceLabel(trip, i, t)} t={t} />)}
        </div>
        <div className="flex flex-row items-end justify-between gap-3 border-t border-slate-100 pt-3 sm:flex-col sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
          <div className="sm:text-right">
            <p className="text-xs text-slate-500">{t("From")}</p>
            <p className="text-2xl font-bold tabular-nums">{formatMoney(from.total)}</p>
            <p className="text-xs text-slate-500">{t("{fare}, total", { fare: from.name })}</p>
          </div>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={panel}
            className="rounded-md bg-orange-600 px-4 py-2 font-semibold text-white hover:bg-orange-700"
          >
            {open ? t("Hide fares") : t("Compare {n} fares", { n: fares.length })}
          </button>
        </div>
      </div>
      <div id={panel} hidden={!open} className="border-t border-slate-200 bg-slate-50 p-4">
        {open ? (
          <>
            <h3 className="sr-only">{t("Fares")}</h3>
            <div className="grid gap-3 md:grid-cols-3">
              {fares.map((f) => {
                const params = new URLSearchParams(query);
                params.set("offer", offer.id);
                params.set("fare", f.code);
                params.set("seen", String(f.total));
                return (
                  <div key={f.code} className="flex flex-col rounded-lg border border-slate-200 bg-white p-4">
                    <h4 className="font-semibold">{f.name}</h4>
                    <p className="text-xs text-slate-500">{t(CABINS[f.cabin])}</p>
                    <div className="my-3"><FareRules fare={f} t={t} /></div>
                    <div className="mt-auto">
                      <p className="text-xl font-bold tabular-nums">{formatMoney(f.total)}</p>
                      <p className="text-xs text-slate-500">
                        {passengers.adults + passengers.children + passengers.infants > 1
                          ? t("{price} per adult", { price: formatMoney(perAdult(f)) })
                          : t("Taxes included")}
                      </p>
                      <Link
                        href={`/flights/fare?${params}`}
                        aria-label={t("Choose {fare} for {price}", { fare: f.name, price: formatMoney(f.total) })}
                        className="mt-3 block rounded-md bg-sky-800 px-4 py-2 text-center font-semibold text-white hover:bg-sky-900"
                      >
                        {t("Choose")}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
            <details className="mt-4 rounded-lg border border-slate-200 bg-white p-4">
              <summary className="cursor-pointer font-medium">{t("Flight details")}</summary>
              <div className="mt-4 space-y-6">
                {offer.slices.map((s, i) => <SliceDetails key={i} slice={s} label={sliceLabel(trip, i, t)} t={t} locale={locale} />)}
              </div>
            </details>
          </>
        ) : null}
      </div>
    </li>
  );
}
