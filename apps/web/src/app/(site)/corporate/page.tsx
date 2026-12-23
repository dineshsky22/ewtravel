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
      <section className="bg-gradient-to-br from-sky-900 to-sky-700">
        <div className="mx-auto max-w-6xl px-4 py-14 text-white sm:px-6">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("Corporate and government travel")}</h1>
          <p className="mt-3 max-w-2xl text-lg text-sky-100">
            {t("One travel partner for your organisation's trips, groups and events, with clear quotations and one team to call.")}
          </p>
          <a href="#request" className="mt-6 inline-block rounded-md bg-orange-600 px-5 py-3 font-semibold text-white hover:bg-orange-700">{t("Request a quotation")}</a>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6" aria-labelledby="services">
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
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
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
