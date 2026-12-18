import Link from "next/link";
import { SearchPanel } from "@/components/search/search-panel";
import { SEARCH_TABS, todayMY } from "@/lib/search";

const ICONS: Record<string, string> = {
  flights: "M2 16l20-6-20-6 3 6-3 6zm3-6h9",
  hotels: "M3 20V6h11v14M14 10h7v10M6 9h2M6 13h2M10 9h1M10 13h1M17 13h1M17 16h1M2 20h20",
  packages: "M4 8h16v12H4zM9 8V5h6v3M4 13h16",
  activities: "M12 3l2.6 5.5 6 .8-4.4 4.1 1.1 6L12 16.6 6.7 19.4l1.1-6L3.4 9.3l6-.8z",
  transport: "M4 16V8a3 3 0 013-3h10a3 3 0 013 3v8M4 16h16v3H4zM7 19v2M17 19v2M4 11h16",
};

const REASONS = [
  { title: "Pay your way", text: "Pay by card, FPX online banking or GrabPay. Payments are processed securely by Stripe." },
  { title: "Deposits for holidays", text: "Hold a package with a deposit and pay the balance later, all from your account." },
  { title: "Everything in one account", text: "See your bookings, download vouchers and ask for changes in one place, on the web or in the app." },
];

export default function Home() {
  return (
    <main id="main">
      <section className="bg-gradient-to-br from-sky-900 via-sky-800 to-sky-700 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 pb-16 pt-12 sm:px-6 sm:pt-16">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">Where do you want to go next?</h1>
            <p className="mt-4 text-lg text-sky-100">Search flights, hotels, holiday packages, activities and transport, and book them all with EW Travel.</p>
          </div>
          <SearchPanel today={todayMY()} />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6" aria-labelledby="book-heading">
        <h2 id="book-heading" className="text-2xl font-semibold">What you can book</h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {SEARCH_TABS.map((t) => (
            <li key={t.key}>
              <Link href={`/${t.key}`} className="group flex h-full flex-col gap-3 rounded-xl border border-slate-200 p-5 hover:border-sky-700 hover:shadow-md">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-8 w-8 text-sky-800" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
                  <path d={ICONS[t.key]} />
                </svg>
                <span className="font-semibold group-hover:text-sky-800">{t.label}</span>
                <span className="text-sm text-slate-600">{t.blurb}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-slate-50" aria-labelledby="why-heading">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 id="why-heading" className="text-2xl font-semibold">Why book with EW Travel</h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {REASONS.map((r) => (
              <div key={r.title} className="rounded-xl bg-white p-6 ring-1 ring-slate-200">
                <h3 className="font-semibold">{r.title}</h3>
                <p className="mt-2 text-slate-600">{r.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-6xl flex-col items-start gap-4 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-semibold">Create a free account</h2>
          <p className="mt-2 text-slate-600">Save time at checkout and keep all your trips together.</p>
        </div>
        <Link href="/signup" className="rounded-md bg-sky-800 px-5 py-3 font-semibold text-white hover:bg-sky-900">Sign up</Link>
      </section>
    </main>
  );
}
