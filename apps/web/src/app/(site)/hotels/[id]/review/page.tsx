// The chosen rooms, checked on the server: every room must fit its group and be available, and the price is
// asked for again. Guest details and payment follow from here (Hotels 2).
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { boardText, describeGroup, Stars } from "@/components/hotels/hotel-parts";
import { getHotelProvider, toHotelSearch } from "@/lib/hotels";
import { fitProblem, priceRoom } from "@/lib/hotels/pricing";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { formatMoney } from "@/lib/money";
import { addDays, checkSearch, describeSearch, type Params } from "@/lib/search";

export const metadata: Metadata = { title: "Your rooms | EW Travel", robots: { index: false } };

export default async function HotelReviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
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
  const { hotel } = result;

  // Check every choice again: it exists, fits its group, and is not chosen more times than there are rooms left.
  const problems: string[] = [];
  const used = new Map<string, number>();
  const chosen = search.rooms.map((request, i) => {
    const option = result.rooms.find((o) => o.code === raw[`r${i + 1}`]);
    if (!option) { problems.push(t("Room {n}: this rate is no longer available.", { n: i + 1 })); return null; }
    const problem = fitProblem(option, request);
    if (problem) { problems.push(`${t("Room {n}", { n: i + 1 })}: ${option.name}. ${t(problem)}.`); return null; }
    used.set(option.code, (used.get(option.code) ?? 0) + 1);
    if (used.get(option.code)! > option.left) { problems.push(t("Room {n}: the hotel has only {left} of these left.", { n: i + 1, left: option.left })); return null; }
    return { request, option, price: priceRoom(option, request, hotel.taxes) };
  });
  const back = `/hotels/${hotel.id}?${query}`;
  if (problems.length) {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold">{t("Choose your rooms again")}</h1>
        <ul role="alert" className="mt-4 list-disc space-y-1 pl-5 text-orange-900">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        <Link href={back} className="mt-6 inline-block rounded-md bg-sky-800 px-4 py-2 font-semibold text-white hover:bg-sky-900">{t("Back to the rooms")}</Link>
      </main>
    );
  }
  const rooms = chosen.filter((c) => c !== null);
  const total = rooms.reduce((s, c) => s + c.price.total, 0);
  const atHotel = rooms.reduce((s, c) => s + (c.price.atHotel?.amount ?? 0), 0);
  const nightDates = Array.from({ length: search.nights }, (_, n) => addDays(search.checkin, n));
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(locale === "ms" ? "ms-MY" : "en-MY", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <main id="main" className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
      <p><Link href={back} className="text-sm text-sky-800 underline">← {t("Change rooms")}</Link></p>
      <h1 className="mt-3 text-2xl font-semibold">{t("Your rooms")}</h1>
      <p className="mt-1"><strong>{hotel.name}</strong> <Stars n={hotel.stars} /></p>
      <p className="text-slate-600">{describeSearch("hotels", values, t, locale)}</p>
      <div className="mt-6 space-y-4">
        {rooms.map((c, i) => (
          <section key={i} className="rounded-xl border border-slate-200 p-5">
            <h2 className="font-semibold">{t("Room {n}", { n: i + 1 })}: {c.option.name}</h2>
            <p className="text-sm text-slate-600">{describeGroup(c.request, t)} · {c.option.bed} · {boardText(c.option, t)}</p>
            <p className={`text-sm ${c.option.refundable ? "text-emerald-700" : "text-slate-600"}`}>
              {c.option.refundable ? t("Free cancellation until {date}", { date: c.option.freeCancelUntil ?? "" }) : t("Non-refundable: no refund if you cancel.")}
            </p>
            <table className="mt-3 w-full text-sm">
              <tbody>
                {c.price.perNight.map((n, k) => (
                  <tr key={k}><th scope="row" className="py-0.5 text-left font-normal text-slate-600">{day(nightDates[k]!)}</th><td className="text-right tabular-nums">{formatMoney(n)}</td></tr>
                ))}
                <tr className="border-t border-slate-100"><th scope="row" className="pt-1 text-left font-normal">{t("Room for {n} nights", { n: c.price.nights })}</th><td className="pt-1 text-right tabular-nums">{formatMoney(c.price.room)}</td></tr>
                {c.price.taxes.map((x) => <tr key={x.name}><th scope="row" className="text-left font-normal">{x.name}</th><td className="text-right tabular-nums">{formatMoney(x.amount)}</td></tr>)}
                <tr className="font-semibold"><th scope="row" className="pt-1 text-left">{t("Room total")}</th><td className="pt-1 text-right tabular-nums">{formatMoney(c.price.total)}</td></tr>
              </tbody>
            </table>
          </section>
        ))}
      </div>
      <section className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
        <p className="flex justify-between text-lg font-bold"><span>{t("Total for the stay")}</span><span className="tabular-nums" data-total>{formatMoney(total)}</span></p>
        <p className="text-sm text-slate-600">{t("Taxes and charges included.")}{atHotel ? ` ${t("+ {amount} tourism tax at the hotel for foreign guests", { amount: formatMoney(atHotel) })}` : ""}</p>
        <p className="mt-3 text-sm text-slate-700">{t("Next: guest details and payment. Online hotel booking opens with the next update.")}</p>
      </section>
    </main>
  );
}
