import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/current";
import { isUuid } from "@/lib/validate";
import { formatMoney } from "@/lib/money";
import { completeDemoPayment, getDemoPayment } from "@/lib/payments/service";

export const metadata: Metadata = { title: "Demo payment | EW Travel", robots: { index: false } };

export default async function DemoPayPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  if (!isUuid(id)) notFound();
  const user = await requireUser(`/pay/demo/${id}`);
  const found = await getDemoPayment(user, id);
  if (!found) notFound();
  const { payment, booking } = found;
  const back = `/account/bookings/${booking.reference}?payment=${payment.id}`;

  async function pay() {
    "use server";
    const me = await requireUser(`/pay/demo/${id}`);
    const done = await completeDemoPayment(me, id);
    redirect(done.ok ? back : `/pay/demo/${id}?error=1`);
  }

  return (
    <main id="main" className="mx-auto flex w-full max-w-md flex-col gap-5 px-6 py-12">
      <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        Demo payment page. No card is needed and no money is taken. The live site uses Stripe here.
      </p>
      <h1 className="text-2xl font-semibold">Pay {formatMoney(payment.amount, payment.currency)}</h1>
      <p className="text-slate-700">Booking {booking.reference}</p>
      {error ? <p className="text-sm text-red-700" role="alert">This payment page has expired or was already used. Go back and start the payment again.</p> : null}
      {payment.state === "created" ? (
        <form action={pay}>
          <button className="w-full rounded-md bg-sky-800 px-4 py-3 font-semibold text-white hover:bg-sky-900">Pay {formatMoney(payment.amount, payment.currency)} (demo)</button>
        </form>
      ) : <p className="text-slate-700">This payment is {payment.state}.</p>}
      <Link href={`${back}&cancelled=1`} className="text-center text-sky-800 underline">Cancel and go back</Link>
    </main>
  );
}
