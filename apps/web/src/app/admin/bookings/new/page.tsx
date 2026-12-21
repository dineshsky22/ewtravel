import { randomUUID } from "node:crypto";
import Link from "next/link";
import { BookingForm } from "@/components/booking-form";
import { requireStaff } from "@/lib/auth/current";
import type { ProductDetails } from "@/lib/bookings/service";
import { listProducts } from "@/lib/content/items";
import { formatMoney } from "@/lib/money";
import { addDays, MAX_DAYS_AHEAD, todayMY } from "@/lib/search";
import { text } from "@/lib/validate";
import { bookForCustomer } from "../actions";

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("bookings.manage");
  const id = text((await searchParams).product);
  const products = (await listProducts({ limit: 500 })).filter((p) => p.priceFrom !== null && !(p.details as ProductDetails).affiliateUrl);
  const product = products.find((p) => p.id === id);
  const today = todayMY();
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <Link href="/admin/bookings" className="text-sm text-sky-800 underline">Back to bookings</Link>
        <h1 className="mt-2 text-2xl font-semibold">New booking for a customer</h1>
      </div>
      <form className="flex gap-2">
        <select name="product" defaultValue={id} aria-label="Product" className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2">
          <option value="">Choose a product</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.en?.title} ({formatMoney(p.priceFrom!, p.currency)})</option>)}
        </select>
        <button className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50">Choose</button>
      </form>
      {product ? (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-lg font-semibold">{product.en?.title}</h2>
          <BookingForm
            key={product.id}
            staff
            action={bookForCustomer}
            product={{ id: product.id, title: product.en?.title ?? "", unitAmount: product.priceFrom!, currency: product.currency, unit: (product.details as ProductDetails).unit }}
            submissionKey={randomUUID()}
            minDate={today}
            maxDate={addDays(today, MAX_DAYS_AHEAD)}
          />
        </div>
      ) : null}
    </div>
  );
}
