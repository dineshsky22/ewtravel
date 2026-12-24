import type { Metadata } from "next";
import Link from "next/link";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { dialString, getSupport, publicSos } from "@/lib/sos";

export const metadata: Metadata = {
  title: "SOS emergency numbers | EW Travel",
  description: "Police, ambulance, fire and tourist police numbers, and Malaysian embassies, for the country you are travelling in.",
};

const SERVICE_TEXT: Record<string, string> = {
  general: "Emergency (all services)", police: "Police", ambulance: "Ambulance", fire: "Fire and rescue", tourist_police: "Tourist police", other: "Other help line",
};

export default async function SosPage({ searchParams }: { searchParams: Promise<{ country?: string }> }) {
  const [locale, countries, support, { country }] = await Promise.all([getLocale(), publicSos(), getSupport(), searchParams]);
  const t = makeT(locale);
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(locale === "ms" ? "ms-MY" : "en-MY", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const chosen = countries.find((c) => c.code === country?.toUpperCase()) ?? countries[0];
  const name = (c: { name: string; nameMs: string }) => (locale === "ms" ? c.nameMs : c.name);
  const safety = chosen ? ((locale === "ms" && chosen.safetyInfoMs) || chosen.safetyInfo).split("\n").map((l) => l.trim()).filter(Boolean) : [];
  return (
    <main id="main">
      <section className="bg-gradient-to-br from-red-700 to-red-600">
        <div className="mx-auto max-w-7xl px-4 py-10 text-white sm:px-6">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("SOS emergency numbers")}</h1>
          <p className="mt-3 max-w-2xl text-lg text-red-50">{t("If you or someone with you is in danger, call the local emergency number now.")}</p>
          {countries.length > 1 ? (
            <form method="get" className="mt-6 flex max-w-md flex-wrap items-end gap-2">
              <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
                {t("Country you are in")}
                <select name="country" defaultValue={chosen?.code} className="h-11 rounded-md border-0 bg-white px-3 text-base text-slate-900">
                  {countries.map((c) => <option key={c.code} value={c.code}>{name(c)}</option>)}
                </select>
              </label>
              <button className="h-11 rounded-md bg-slate-900 px-4 font-semibold text-white hover:bg-slate-800">{t("Show numbers")}</button>
            </form>
          ) : null}
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_20rem]">
        {chosen ? (
          <div className="flex flex-col gap-8">
            <section aria-labelledby="numbers">
              <h2 id="numbers" className="text-2xl font-semibold">{t("Official emergency numbers")}: {name(chosen)}</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {chosen.contacts.map((n) => (
                  <li key={`${n.service}-${n.number}`} className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4">
                    <span className="text-sm font-medium text-slate-600">{t(SERVICE_TEXT[n.service] ?? n.label)}{!(SERVICE_TEXT[n.service] ?? "").toLowerCase().includes(n.label.toLowerCase()) ? ` · ${n.label}` : ""}</span>
                    <a href={`tel:${dialString(n.number)}`} className="flex items-center justify-between rounded-md bg-red-600 px-4 py-3 text-2xl font-bold text-white hover:bg-red-700">
                      {n.number}<span className="text-base font-semibold">{t("Call")}</span>
                    </a>
                    {n.note ? <p className="text-sm text-slate-700">{n.note}</p> : null}
                    <p className="text-xs text-slate-500">
                      {t("Source")}: <a href={n.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{n.sourceName}</a> · {t("Checked on")} {day(n.verifiedOn)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            {chosen.code !== "MY" ? <section aria-labelledby="embassies">
              <h2 id="embassies" className="text-xl font-semibold">{t("Malaysian embassies and consulates")}</h2>
              {chosen.embassies.length ? (
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {chosen.embassies.map((e) => (
                    <li key={e.name + e.city} className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white p-4 text-sm">
                      <strong className="text-base">{e.name}</strong>
                      <span className="text-slate-600">{e.city}</span>
                      {e.address ? <span className="text-slate-700">{e.address}</span> : null}
                      {e.phone ? <a href={`tel:${dialString(e.phone)}`} className="font-semibold text-sky-800 underline">{e.phone}</a> : null}
                      {e.emergencyPhone ? <span>{t("After hours")}: <a href={`tel:${dialString(e.emergencyPhone)}`} className="font-semibold text-sky-800 underline">{e.emergencyPhone}</a></span> : null}
                      {e.email ? <a href={`mailto:${e.email}`} className="text-sky-800 underline">{e.email}</a> : null}
                      {e.website ? <a href={e.website} target="_blank" rel="noopener noreferrer" className="text-sky-800 underline">{t("Website")}</a> : null}
                      <span className="mt-1 text-xs text-slate-500">{t("Source")}: <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{e.sourceName}</a> · {t("Checked on")} {day(e.verifiedOn)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-slate-600">{t("No embassy details have been checked for this country yet.")}</p>}
            </section> : null}

            {safety.length ? (
              <section aria-labelledby="safety">
                <h2 id="safety" className="text-xl font-semibold">{t("Safety information")}</h2>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-700">{safety.map((l) => <li key={l}>{l}</li>)}</ul>
              </section>
            ) : null}
          </div>
        ) : <p className="text-slate-600">{t("Emergency numbers will appear here once our team has checked them with the official sources.")}</p>}

        <aside aria-labelledby="support" className="flex h-fit flex-col gap-3 rounded-lg border border-sky-200 bg-sky-50 p-5">
          <h2 id="support" className="text-lg font-semibold text-sky-900">{t("EW Travel support")}</h2>
          <p className="text-sm text-slate-700">{t("For help with your booking. This is not an emergency service: in an emergency call the official number first.")}</p>
          {support.hours ? <p className="text-sm font-medium">{support.hours}</p> : null}
          {support.phone ? <a href={`tel:${dialString(support.phone)}`} className="rounded-md bg-sky-800 px-4 py-2 text-center font-semibold text-white hover:bg-sky-900">{support.phone}</a> : null}
          {support.whatsapp ? <a href={`https://wa.me/${dialString(support.whatsapp).replace("+", "")}`} target="_blank" rel="noopener noreferrer" className="text-sky-800 underline">WhatsApp {support.whatsapp}</a> : null}
          {support.email ? <a href={`mailto:${support.email}`} className="text-sky-800 underline">{support.email}</a> : null}
          {!support.phone && !support.whatsapp && !support.email ? <Link href="/account/bookings" className="text-sky-800 underline">{t("Contact us from your booking page")}</Link> : null}
        </aside>
      </div>
    </main>
  );
}
