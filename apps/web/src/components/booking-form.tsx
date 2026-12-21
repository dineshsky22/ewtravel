"use client";
// One booking form for customers (/book) and staff (/admin/bookings/new).
import { useActionState, useState } from "react";
import type { FormState } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/form";
import { formatMoney } from "@/lib/money";

type Props = {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  product: { id: string; title: string; unitAmount: number; currency: string; unit?: string };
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
  const total = Number.isInteger(quantity) && quantity > 0 ? unitAmount * quantity : 0;
  return (
    <form action={submit} className="flex flex-col gap-4" noValidate>
      <FormMessage error={state?.message} />
      <input type="hidden" name="productId" value={product.id} />
      <input type="hidden" name="submissionKey" value={submissionKey} />
      <input type="hidden" name="unitAmount" value={unitAmount} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" name="startsOn" type="date" min={minDate} max={maxDate} required defaultValue={v?.startsOn} error={e?.startsOn} />
        <Field label={product.unit ? `Quantity (per ${product.unit})` : "Quantity"} name="quantity" type="number" min="1" max="50" required
          value={Number.isNaN(quantity) ? "" : String(quantity)} onChange={(x) => setQuantity(x.target.valueAsNumber)} error={e?.quantity} />
      </div>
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
      {staff ? null : <p className="text-sm text-slate-600">You are not charged now. We confirm the booking with the provider and email you.</p>}
    </form>
  );
}
