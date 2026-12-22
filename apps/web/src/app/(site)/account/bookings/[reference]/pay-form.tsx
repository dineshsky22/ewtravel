"use client";
import { useActionState } from "react";
import { payBooking } from "@/app/actions/booking";
import { FormMessage, SubmitButton } from "@/components/form";

export function PayForm({ reference, due, deposit, balanceDueOn }: { reference: string; due: string; deposit: string | null; balanceDueOn: string | null }) {
  const [state, action] = useActionState(payBooking, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <FormMessage error={state?.message} />
      <input type="hidden" name="reference" value={reference} />
      {deposit ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">How much do you want to pay now?</legend>
          <label className="flex items-center gap-2"><input type="radio" name="choice" value="deposit" defaultChecked /> Deposit {deposit}, balance by {balanceDueOn}</label>
          <label className="flex items-center gap-2"><input type="radio" name="choice" value="full" /> Full amount {due}</label>
        </fieldset>
      ) : <input type="hidden" name="choice" value="full" />}
      <p className="text-sm text-slate-600">You pay on Stripe&apos;s secure page by card, FPX online banking or e-wallet. We never see or keep your card details.</p>
      <div><SubmitButton pendingText="Opening the payment page…">Pay now</SubmitButton></div>
    </form>
  );
}
