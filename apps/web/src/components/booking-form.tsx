"use client";
// One booking form for customers (/book) and staff (/admin/bookings/new).
import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions/auth";
import { Field, FormMessage, Select, SubmitButton, TextArea } from "@/components/form";
import { formatMoney } from "@/lib/money";

type Props = {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  product: {
    id: string; title: string; unitAmount: number; currency: string; unit?: string;
    /** Packages: one count per price type instead of a single quantity. */
    priceTypes?: { key: string; label: string; amount: number }[];
    /** Packages with fixed departures: choose one of these dates. */
    departures?: string[];
    deposit?: string | null;
  };
  submissionKey: string;
  minDate: string;
  maxDate: string;
  contact?: { name: string; email: string; phone: string };
  staff?: boolean;
};

export function BookingForm({ action, product, submissionKey, minDate, maxDate, contact, staff }: Props) {
  const [state, submit] = useActionState(action, undefined);
  const v = state?.values;
  const e = state?.errors;
  const [quantity, setQuantity] = useState(1);
  // After a price change the server sends back the new price, and sending the form again accepts it.
  const unitAmount = v?.unitAmount ? Number(v.unitAmount) : product.unitAmount;
  const types = product.priceTypes ?? [];
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(types.map((t, i) => [t.key, Number(v?.[`pt.${t.key}`] ?? (i === 0 ? 2 : 0))])));
  const total = types.length
    ? types.reduce((s, t) => s + t.amount * (counts[t.key] || 0), 0)
    : Number.isInteger(quantity) && quantity > 0 ? unitAmount * quantity : 0;
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return (
    <form action={submit} className="flex flex-col gap-4" noValidate>
      <FormMessage error={state?.message} />
      <input type="hidden" name="productId" value={product.id} />
      <input type="hidden" name="submissionKey" value={submissionKey} />
      <input type="hidden" name="unitAmount" value={unitAmount} />
      {types.length ? <input type="hidden" name="expectedTotal" value={total} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        {product.departures?.length ? (
          <Select label="Departure date" name="startsOn" defaultValue={v?.startsOn ?? ""} error={e?.startsOn}
            options={[["", "Choose a date"], ...product.departures.filter((d) => d >= minDate).map((d) => [d, day(d)] as const)]} />
        ) : <Field label="Date" name="startsOn" type="date" min={minDate} max={maxDate} required defaultValue={v?.startsOn} error={e?.startsOn} />}
        {types.length ? null : (
          <Field label={product.unit ? `Quantity (per ${product.unit})` : "Quantity"} name="quantity" type="number" min="1" max="50" required
            value={Number.isNaN(quantity) ? "" : String(quantity)} onChange={(x) => setQuantity(x.target.valueAsNumber)} error={e?.quantity} />
        )}
      </div>
      {types.length ? (
        <fieldset className="rounded-lg border border-slate-200 p-4">
          <legend className="px-1 text-sm font-medium">Travellers and prices</legend>
          <div className="flex flex-col divide-y divide-slate-100">
            {types.map((t) => (
              <label key={t.key} className="flex items-center justify-between gap-3 py-2">
                <span>{t.label}<span className="block text-sm text-slate-600">{formatMoney(t.amount, product.currency)} per person</span></span>
                <input type="number" name={`pt.${t.key}`} min="0" max="20" value={counts[t.key] ?? 0} aria-label={`Number of ${t.label}`}
                  onChange={(x) => setCounts((c) => ({ ...c, [t.key]: Math.max(0, Math.min(20, x.target.valueAsNumber || 0)) }))}
                  className="w-20 rounded-md border border-slate-300 px-2 py-1.5 text-right" />
              </label>
            ))}
          </div>
          {e?.quantity ? <p className="mt-2 text-sm text-red-700">{e.quantity}</p> : null}
        </fieldset>
      ) : null}
      <Field label={staff ? "Customer's full name" : "Contact name"} name="contactName" required maxLength={120} defaultValue={v?.contactName ?? contact?.name} error={e?.contactName} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={staff ? "Customer's email" : "Contact email"} name="contactEmail" type="email" required defaultValue={v?.contactEmail ?? contact?.email} error={e?.contactEmail} />
        <Field label="Mobile number (optional)" name="contactPhone" type="tel" defaultValue={v?.contactPhone ?? contact?.phone} error={e?.contactPhone} />
      </div>
      <TextArea label="Travellers" name="travellers" rows={3} defaultValue={v?.travellers} error={e?.travellers} hint="One full name on each line, as shown on the passport or IC." />
      <TextArea label="Note (optional)" name="note" rows={2} maxLength={1000} defaultValue={v?.note} error={e?.note} />
      <div className="flex items-center justify-between border-t border-slate-200 pt-4">
        <p>Total <strong className="ml-2 text-xl tabular-nums">{formatMoney(total, product.currency)}</strong></p>
        <SubmitButton pendingText="Booking…">{staff ? "Create booking" : "Book"}</SubmitButton>
      </div>
      {product.deposit && !staff ? <p className="text-sm text-slate-700">Pay a deposit of {product.deposit} of the total after booking, and the balance before travel.</p> : null}
      {staff ? null : <p className="text-sm text-slate-600">You are not charged now. You pay on your booking page after booking.</p>}
    </form>
  );
}
