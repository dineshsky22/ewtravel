// Guest details and payment for the chosen rooms. The customer must be logged in, so the booking lands in My Bookings.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import { HotelCheckoutForm } from "@/components/hotels/checkout-form";
import { boardText, describeGroup, Stars } from "@/components/hotels/hotel-parts";
import { requireUser } from "@/lib/auth/current";
import { getHotelProvider, toHotelSearch } from "@/lib/hotels";
import { chooseRooms, freeCancelUntil, payChoices, roomsAtHotel, roomsTotal } from "@/lib/hotels/booking";
import { englishT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { checkSearch, describeSearch, type Params } from "@/lib/search";

export const metadata: Metadata = { title: "Guest details | EW Travel", robots: { index: false } };

export default async function HotelCheckoutPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const raw: Params = Object.fromEntries(Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const here = `/hotels/${id}/checkout?${new URLSearchParams(raw as Record<string, string>)}`;
  const user = await requireUser(here);
  const t = englishT;
  const { values, errors } = checkSearch("hotels", raw);
  const query = new URLSearchParams(values as Record<string, string>).toString();
  const provider = getHotelProvider();
  const search = toHotelSearch(values);
  const result = provider && !Object.keys(errors).length ? await provider.getHotel(search, id) : null;
  if (!result) notFound();
  const { problems, rooms } = chooseRooms(result, search, raw, t);
  const back = `/hotels/${id}?${query}`;
  if (problems.length || rooms.length !== search.rooms.length) {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold">Choose your rooms again</h1>
        <ul role="alert" className="mt-4 list-disc space-y-1 pl-5 text-orange-900">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        <Link href={back} className="mt-6 inline-block rounded-md bg-sky-800 px-4 py-2 font-semibold text-white hover:bg-sky-900">Back to the rooms</Link>
      </main>
    );
  }
  if (user.kind !== "customer") {
    return (
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-semibold">Staff accounts cannot book here</h1>
        <p className="mt-2 text-slate-600">Log in with a customer account to book these rooms.</p>
      </main>
    );
  }
  const { hotel } = result;
  const total = roomsTotal(rooms);
  const atHotel = roomsAtHotel(rooms);
  const until = freeCancelUntil(rooms);
  const policy = until ? `free cancellation until ${until}; after that no refund.` : "non-refundable; no refund if you cancel or do not arrive.";
  const choiceCodes = rooms.map((c) => c.option.code);
  const hidden = { ...Object.fromEntries(Object.entries(values).map(([k, v]) => [`s.${k}`, v ?? ""])), hotelId: hotel.id, choices: choiceCodes.join(",") };
  return (
    <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
      <p><Link href={`/hotels/${id}/review?${query}&${choiceCodes.map((c, i) => `r${i + 1}=${encodeURIComponent(c)}`).join("&")}`} className="text-sm text-sky-800 underline">← Back to your rooms</Link></p>
      <h1 className="mt-3 text-2xl font-semibold">Guest details</h1>
      <p className="mt-1 text-slate-600">{describeSearch("hotels", values)}</p>
      {provider!.testData ? <p className="mt-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">Test hotels. Bookings made with them are tests, not valid for a stay.</p> : null}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <HotelCheckoutForm
          hidden={hidden}
          rooms={rooms.map((c) => ({ label: `${c.option.name}, ${describeGroup(c.request, t)}` }))}
          total={total}
          currency={hotel.currency}
          choices={payChoices(rooms, search.checkin)}
          policy={policy}
          contact={{ name: user.fullName, email: user.email, phone: user.phone ?? "" }}
          submissionKey={randomUUID()}
        />
        <aside className="h-fit rounded-xl border border-slate-200 bg-slate-50 p-5 lg:sticky lg:top-20">
          <h2 className="font-semibold">{hotel.name}</h2>
          <p><Stars n={hotel.stars} /></p>
          <p className="text-sm text-slate-600">{hotel.address}</p>
          <p className="mt-2 text-sm">Check-in from {hotel.checkInFrom}, check-out by {hotel.checkOutBy}</p>
          <ul className="mt-3 space-y-2 text-sm">
            {rooms.map((c, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span>{c.option.name}<span className="block text-slate-500">{boardText(c.option, t)}</span></span>
                <span className="tabular-nums">{formatMoney(c.price.total)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between border-t border-slate-200 pt-3 text-lg font-bold"><span>Total</span><span className="tabular-nums" data-total>{formatMoney(total, hotel.currency)}</span></p>
          <p className="text-sm text-slate-600">Taxes and charges included.{atHotel ? ` + ${formatMoney(atHotel)} tourism tax at the hotel for foreign guests.` : ""}</p>
          <p className={`mt-3 text-sm ${until ? "text-emerald-700" : "text-slate-700"}`}>{until ? `Free cancellation until ${until}` : "Non-refundable"}</p>
        </aside>
      </div>
    </main>
  );
}
