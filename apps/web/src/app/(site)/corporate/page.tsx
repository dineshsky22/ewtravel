import Image from "next/image";
import type { Metadata } from "next";
import { EnquiryForm } from "@/components/corporate/enquiry-form";
import { getCurrentUser } from "@/lib/auth/current";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { todayMY } from "@/lib/search";

export const metadata: Metadata = {
  title: "Corporate and government travel | EW Travel",
  description: "Business travel, group and delegation trips, and events for companies and government agencies. Request a quotation.",
};

const SERVICES = [
  ["Domestic business travel", "Flights, hotels and ground transport across Malaysia, arranged around your meetings."],
  ["International business travel", "Flights, hotels, visa advice and airport transfers for trips abroad."],
  ["Group and delegation travel", "Official visits, study trips and delegations, with rooming lists and one point of contact."],
  ["Events and conferences", "Travel and stays for conferences, exhibitions, retreats and incentive trips."],
  ["Customised travel", "Anything else your organisation needs, planned to your policy and budget."],
] as const;

const STEPS = [
  ["Send your request", "Tell us about the trip and attach any documents."],
  ["Get a reference", "You receive a reference number by email straight away."],
  ["Receive a quotation", "Our corporate team prepares a quotation and contacts you."],
  ["Confirm and travel", "Once you approve it, we book everything and send the documents."],
] as const;

export default async function CorporatePage() {
  const [locale, user] = await Promise.all([getLocale(), getCurrentUser()]);
  const t = makeT(locale);
  const defaults = user?.kind === "customer" ? { contactName: user.fullName, email: user.email, phone: user.phone ?? undefined } : {};
  return (
    <main id="main">
      <section className="relative isolate overflow-hidden bg-sky-950">
        <Image src="/images/city.jpg" alt="" fill preload sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-sky-950/95 via-sky-950/70 to-sky-950/30" />
        <div className="mx-auto max-w-7xl px-4 py-20 text-white sm:px-6 sm:py-28">
          <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.3em] text-orange-300"><span aria-hidden="true" className="h-px w-10 bg-orange-300" />EW Travel</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold sm:text-5xl">{t("Corporate and government travel")}</h1>
          <p className="mt-4 max-w-2xl text-lg text-white/80">
            {t("One travel partner for your organisation's trips, groups and events, with clear quotations and one team to call.")}
          </p>
          <a href="#request" className="mt-8 inline-block rounded-full bg-orange-300 px-7 py-3.5 font-semibold text-sky-950 shadow-lg shadow-black/20 transition hover:bg-orange-200">{t("Request a quotation")}</a>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6" aria-labelledby="services">
        <h2 id="services" className="text-2xl font-semibold">{t("What we arrange")}</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map(([title, text]) => (
            <li key={title} className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="font-semibold text-slate-900">{t(title)}</h3>
              <p className="mt-1 text-sm text-slate-600">{t(text)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-slate-50" aria-labelledby="how">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <h2 id="how" className="text-2xl font-semibold">{t("How it works")}</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="rounded-lg bg-white p-5 shadow-sm">
                <span className="flex size-8 items-center justify-center rounded-full bg-sky-800 text-sm font-semibold text-white" aria-hidden="true">{i + 1}</span>
                <h3 className="mt-3 font-semibold">{t(title)}</h3>
                <p className="mt-1 text-sm text-slate-600">{t(text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="request" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-12 sm:px-6" aria-labelledby="request-heading">
        <h2 id="request-heading" className="text-2xl font-semibold">{t("Request a quotation")}</h2>
        <p className="mt-2 text-slate-600">{t("No account needed. Our corporate team will contact you about your quotation.")}</p>
        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <EnquiryForm locale={locale} today={todayMY()} defaults={defaults} />
        </div>
      </section>
    </main>
  );
}
