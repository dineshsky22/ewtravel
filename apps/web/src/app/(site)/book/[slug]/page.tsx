import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { bookOnline } from "@/app/actions/booking";
import { BookingForm } from "@/components/booking-form";
import { requireUser } from "@/lib/auth/current";
import type { ProductDetails } from "@/lib/bookings/service";
import { getPublishedProduct } from "@/lib/content/items";
import { addDays, MAX_DAYS_AHEAD, todayMY } from "@/lib/search";

export const metadata: Metadata = { title: "Book | EW Travel", robots: { index: false } };

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(`/book/${slug}`);
  const product = await getPublishedProduct(slug);
  if (!product) notFound();
  if (user.kind === "staff") redirect(`/admin/bookings/new?product=${product.id}`);
  const details = product.details as ProductDetails;
  if (product.bookingMode !== "book_now" || product.priceFrom === null || details.affiliateUrl) redirect(`/products/${slug}`);
  const today = todayMY();
  const title = product.en?.title ?? "";
  return (
    <main id="main" className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <Link href={`/products/${slug}`} className="text-sm text-sky-800 underline">Back</Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold">Book: {title}</h1>
      <BookingForm
        action={bookOnline}
        product={{
          id: product.id, title, unitAmount: product.priceFrom, currency: product.currency, unit: details.unit,
          priceTypes: details.priceTypes?.length ? details.priceTypes : undefined, departures: details.departures?.length ? details.departures : undefined,
          deposit: details.depositPercent ? `${details.depositPercent}%` : null,
        }}
        submissionKey={randomUUID()}
        minDate={today}
        maxDate={addDays(today, MAX_DAYS_AHEAD)}
        contact={{ name: user.fullName, email: user.email, phone: user.phone ?? "" }}
      />
    </main>
  );
}
