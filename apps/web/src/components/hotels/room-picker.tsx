"use client";
// Choose a room for each group in the search. A room that does not fit the group cannot be chosen, and the
// same rate cannot be chosen more times than the hotel has rooms left. The server checks both again.
import { useState } from "react";
import { cheapestStay, fitProblem, priceRoom } from "@/lib/hotels/pricing";
import type { HotelResult } from "@/lib/hotels/types";
import { makeT, type Locale } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import type { RoomRequest } from "@/lib/search";
import { boardText, describeGroup } from "./hotel-parts";

export function RoomPicker({ result, requests, hidden, locale }: { result: HotelResult; requests: RoomRequest[]; hidden: Record<string, string>; locale: Locale }) {
  const t = makeT(locale);
  const { hotel, rooms } = result;
  const [choice, setChoice] = useState<(string | null)[]>(() => {
    const best = cheapestStay(result, requests);
    return requests.map((_, i) => best?.[i]?.option.code ?? null);
  });
  const usedElsewhere = (code: string, i: number) => choice.filter((c, k) => k !== i && c === code).length;
  const types = [...new Set(rooms.map((o) => o.name))];
  const chosen = choice.map((code, i) => {
    const option = rooms.find((o) => o.code === code);
    return option ? { option, price: priceRoom(option, requests[i]!, hotel.taxes) } : null;
  });
  const complete = chosen.every(Boolean);
  const total = chosen.reduce((s, c) => s + (c?.price.total ?? 0), 0);
  const atHotel = chosen.reduce((s, c) => s + (c?.price.atHotel?.amount ?? 0), 0);
  const taxes = chosen.reduce((s, c) => s + (c ? c.price.total - c.price.room : 0), 0);

  return (
    <form method="get" action={`/hotels/${hotel.id}/review`} className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="space-y-6">
        {requests.map((request, i) => (
          <fieldset key={i} className="rounded-xl border border-slate-200 p-4">
            <legend className="px-1 text-lg font-semibold">{t("Room {n}", { n: i + 1 })}: <span className="font-normal">{describeGroup(request, t)}</span></legend>
            <div className="mt-2 space-y-4">
              {types.map((name) => {
                const options = rooms.filter((o) => o.name === name);
                const sample = options[0]!;
                const problem = fitProblem(sample, request);
                return (
                  <div key={name} className={problem ? "opacity-70" : ""}>
                    <p className="font-medium">{name} <span className="text-sm font-normal text-slate-500">· {sample.bed} · {sample.sizeSqm} m² · {t("up to {n} guests", { n: sample.maxOccupancy })}</span></p>
                    {problem ? <p className="text-sm text-orange-800">{t(problem)}</p> : null}
                    <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                      {options.map((o) => {
                        const full = usedElsewhere(o.code, i) >= o.left;
                        const price = priceRoom(o, request, hotel.taxes);
                        const disabled = !!problem || full;
                        return (
                          <li key={o.code}>
                            <label className={`flex h-full items-start gap-3 rounded-md border p-3 text-sm ${disabled ? "cursor-not-allowed border-slate-200 bg-slate-50" : "cursor-pointer border-slate-300 has-checked:border-sky-700 has-checked:bg-sky-50"}`}>
                              <input type="radio" name={`r${i + 1}`} value={o.code} checked={choice[i] === o.code} disabled={disabled}
                                onChange={() => setChoice(choice.map((c, k) => (k === i ? o.code : c)))} className="mt-1 accent-sky-700" />
                              <span className="flex-1">
                                <span className="block font-medium">{boardText(o, t)}</span>
                                <span className={`block ${o.refundable ? "text-emerald-700" : "text-slate-500"}`}>
                                  {o.refundable ? t("Free cancellation until {date}", { date: o.freeCancelUntil ?? "" }) : t("Non-refundable")}
                                </span>
                                {o.left <= 2 ? <span className="block text-orange-700">{t("Only {n} left", { n: o.left })}</span> : null}
                                {full ? <span className="block text-orange-700">{t("None left for this room")}</span> : null}
                              </span>
                              <span className="text-right">
                                <span className="block font-semibold tabular-nums">{formatMoney(price.total)}</span>
                                <span className="block text-xs text-slate-500">{t("{n} nights", { n: price.nights })}</span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
              {rooms.every((o) => fitProblem(o, request)) ? <p className="text-sm text-orange-800">{t("No room at this hotel fits this group. Split the group into more rooms and search again.")}</p> : null}
            </div>
          </fieldset>
        ))}
      </div>
      <aside className="space-y-3 lg:sticky lg:top-4 lg:self-start">
        <section className="rounded-xl border border-slate-200 bg-white p-5" aria-labelledby="stay-h">
          <h2 id="stay-h" className="text-lg font-semibold">{t("Your stay")}</h2>
          <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-1 text-sm">
            {chosen.map((c, i) => (
              <div key={i} className="contents">
                <dt>{t("Room {n}", { n: i + 1 })}: {c ? `${c.option.name}, ${boardText(c.option, t).toLowerCase()}` : t("not chosen")}</dt>
                <dd className="text-right tabular-nums">{c ? formatMoney(c.price.room) : "–"}</dd>
              </div>
            ))}
            <dt>{t("Taxes and charges")}</dt><dd className="text-right tabular-nums">{formatMoney(taxes)}</dd>
            <dt className="border-t border-slate-200 pt-2 text-base font-bold">{t("Total")}</dt>
            <dd className="border-t border-slate-200 pt-2 text-right text-base font-bold tabular-nums" aria-live="polite">{formatMoney(total)}</dd>
          </dl>
          {atHotel ? <p className="mt-2 text-xs text-slate-500">{t("+ {amount} tourism tax at the hotel for foreign guests", { amount: formatMoney(atHotel) })}</p> : null}
          <button type="submit" disabled={!complete} className="mt-4 w-full rounded-md bg-orange-600 px-4 py-2 font-semibold text-white hover:bg-orange-700 disabled:opacity-50">
            {t("Choose these rooms")}
          </button>
          {!complete ? <p className="mt-2 text-sm text-orange-800">{t("Choose a room for each group.")}</p> : null}
        </section>
      </aside>
    </form>
  );
}
