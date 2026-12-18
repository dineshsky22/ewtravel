import Link from "next/link";
import { NAV_LINKS } from "./site-header";

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto bg-slate-900 text-slate-300">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div className="flex flex-col gap-3 lg:col-span-2">
          <p className="text-lg font-bold text-white">EW <span className="text-orange-500">Travel</span></p>
          <p className="max-w-sm text-sm">Flights, hotels, holiday packages, activities and transport, booked in one place.</p>
          <p className="text-sm">Secure payments by card, FPX and GrabPay, processed by Stripe.</p>
        </div>
        <nav aria-label="Book">
          <h2 className="mb-3 text-sm font-semibold text-white">Book</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {NAV_LINKS.map((l) => <li key={l.href}><Link href={l.href} className="hover:text-white hover:underline">{l.label}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label="Your account">
          <h2 className="mb-3 text-sm font-semibold text-white">Your account</h2>
          <ul className="flex flex-col gap-2 text-sm">
            <li><Link href="/account" className="hover:text-white hover:underline">My bookings</Link></li>
            <li><Link href="/login" className="hover:text-white hover:underline">Log in</Link></li>
            <li><Link href="/signup" className="hover:text-white hover:underline">Create an account</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-slate-800">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-slate-400 sm:px-6">© {year} East West Travel Sdn. Bhd. All rights reserved.</p>
      </div>
    </footer>
  );
}
