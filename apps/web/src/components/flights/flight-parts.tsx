// Pieces shared by the flight results and the chosen-fare page. No hooks, so both server and browser pages can use them.
import { airportName, findAirport } from "@/lib/airports";
import type { T } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { dayShift, duration, stops } from "@/lib/flights/results";
import type { Fare, Slice } from "@/lib/flights/types";

const time = (local: string) => local.slice(11, 16);
const city = (code: string) => findAirport(code)?.city ?? code;

export function formatDay(local: string, locale: "en" | "ms" = "en"): string {
  return new Date(`${local.slice(0, 10)}T00:00:00Z`).toLocaleDateString(locale === "ms" ? "ms-MY" : "en-MY", {
    weekday: "short", day: "numeric", month: "short", timeZone: "UTC",
  });
}

export function sliceLabel(trip: string, i: number, t: T): string {
  if (trip === "return") return i === 0 ? t("Outbound") : t("Return flight");
  if (trip === "multi") return t("Flight {n}", { n: i + 1 });
  return t("Depart");
}

export function stopsText(s: Slice, t: T): string {
  const n = stops(s);
  if (n === 0) return t("Direct");
  const via = s.segments.slice(1).map((g) => g.from).join(", ");
  return `${n === 1 ? t("1 stop") : t("{n} stops", { n })} (${via})`;
}

/** One line of a result: 08:15 KUL ——— 2h 10m, Direct ——— 09:25 BKK */
export function SliceLine({ slice, label, t }: { slice: Slice; label: string; t: T }) {
  const first = slice.segments[0]!;
  const last = slice.segments.at(-1)!;
  const shift = dayShift(first.departLocal, last.arriveLocal);
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-lg font-semibold tabular-nums">{time(first.departLocal)}</p>
        <p className="text-sm text-slate-600" title={airportName(first.from)}>{first.from}</p>
      </div>
      <div className="text-center text-xs text-slate-600">
        <p>{duration(slice.durationMin)}</p>
        <div className="relative my-1 h-px bg-slate-300" aria-hidden>
          {slice.segments.slice(1).map((g, i, all) => (
            <span key={g.from + i} className="absolute -top-1 h-2 w-2 rounded-full bg-orange-500" style={{ left: `${((i + 1) / (all.length + 1)) * 100}%` }} />
          ))}
        </div>
        <p className={stops(slice) ? "text-orange-700" : "text-emerald-700"}>{stopsText(slice, t)}</p>
      </div>
      <div className="text-right">
        <p className="text-xs text-slate-500">&nbsp;</p>
        <p className="text-lg font-semibold tabular-nums">
          {time(last.arriveLocal)}
          {shift ? <sup className="ml-0.5 text-xs text-orange-700" title={t("Arrives {days} day(s) later", { days: shift })}>{shift}</sup> : null}
        </p>
        <p className="text-sm text-slate-600" title={airportName(last.to)}>{last.to}</p>
      </div>
    </div>
  );
}

/** Every flight of a slice with its number, plane and the wait between flights. Times are local to each airport. */
export function SliceDetails({ slice, label, t, locale }: { slice: Slice; label: string; t: T; locale: "en" | "ms" }) {
  return (
    <div>
      <h4 className="font-semibold">{label}: {city(slice.from)} {t("to")} {city(slice.to)}</h4>
      <p className="text-sm text-slate-600">{formatDay(slice.segments[0]!.departLocal, locale)} · {duration(slice.durationMin)} · {stopsText(slice, t)}</p>
      <ol className="mt-3 space-y-3 border-l-2 border-slate-200 pl-4">
        {slice.segments.map((g, i) => {
          const prev = slice.segments[i - 1];
          const wait = prev ? Math.round((Date.parse(g.departAt) - Date.parse(prev.arriveAt)) / 60_000) : 0;
          return (
            <li key={g.flightNumber + i} className="text-sm">
              {prev ? (
                <p className="mb-3 rounded bg-orange-50 px-2 py-1 text-orange-800">
                  {t("Change planes in {city}, wait {time}", { city: city(g.from), time: duration(wait) })}
                </p>
              ) : null}
              <p>
                <span className="font-semibold tabular-nums">{time(g.departLocal)}</span> {airportName(g.from)}
                {g.departLocal.slice(0, 10) !== slice.segments[0]!.departLocal.slice(0, 10) ? <span className="text-slate-500"> ({formatDay(g.departLocal, locale)})</span> : null}
              </p>
              <p className="my-1 text-slate-500">{g.carrierName} {g.flightNumber} · {g.aircraft} · {duration(g.durationMin)}</p>
              <p>
                <span className="font-semibold tabular-nums">{time(g.arriveLocal)}</span> {airportName(g.to)}
                {g.arriveLocal.slice(0, 10) !== slice.segments[0]!.departLocal.slice(0, 10) ? <span className="text-slate-500"> ({formatDay(g.arriveLocal, locale)})</span> : null}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** What a fare includes, one line each, with a tick or a cross for people who scan. */
export function fareRules(f: Fare, t: T): { ok: boolean; text: string }[] {
  const money = (sen?: number) => formatMoney(sen ?? 0, f.currency);
  return [
    { ok: true, text: t("Cabin bag {kg} kg", { kg: f.cabinBagKg }) },
    f.checkedBagKg ? { ok: true, text: t("Checked bag {kg} kg", { kg: f.checkedBagKg }) } : { ok: false, text: t("No checked bag") },
    f.changes === "free" ? { ok: true, text: t("Free changes") }
      : f.changes === "fee" ? { ok: true, text: t("Changes for {fee} plus any fare difference", { fee: money(f.changeFee) }) }
      : { ok: false, text: t("No changes") },
    f.refunds === "free" ? { ok: true, text: t("Full refund") }
      : f.refunds === "fee" ? { ok: true, text: t("Refund less a {fee} fee", { fee: money(f.refundFee) }) }
      : { ok: false, text: t("No refund") },
    f.seats === "all_free" ? { ok: true, text: t("Choose any seat free") }
      : f.seats === "standard_free" ? { ok: true, text: t("Standard seats free") }
      : { ok: false, text: t("Seat choice costs extra") },
    f.meal ? { ok: true, text: t("Meal included") } : { ok: false, text: t("Meals to buy on board") },
  ];
}

export function FareRules({ fare, t }: { fare: Fare; t: T }) {
  return (
    <ul className="space-y-1 text-sm">
      {fareRules(fare, t).map((r) => (
        <li key={r.text} className="flex gap-2">
          <span aria-hidden className={r.ok ? "text-emerald-700" : "text-slate-400"}>{r.ok ? "✓" : "✕"}</span>
          <span className={r.ok ? "" : "text-slate-500"}>{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function TestDataNote({ t }: { t: T }) {
  return (
    <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <strong>{t("Test flights.")}</strong> {t("These flights and prices are examples while we connect our airline supplier. Bookings made with them are tests, not valid for travel.")}
    </p>
  );
}
