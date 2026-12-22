"use client";
import { useActionState, useState } from "react";
import { Field, FormMessage, Select, SubmitButton } from "@/components/form";
import { checkPaymentWithStripe, checkRefundWithStripe, refund } from "./actions";

export function CheckPayment({ paymentId }: { paymentId: string }) {
  const [state, action] = useActionState(checkPaymentWithStripe, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="paymentId" value={paymentId} />
      <SubmitButton plain pendingText="Checking…">Check with Stripe</SubmitButton>
      <FormMessage error={state?.message} success={state?.success} />
    </form>
  );
}

export function CheckRefund({ refundId }: { refundId: string }) {
  const [state, action] = useActionState(checkRefundWithStripe, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="refundId" value={refundId} />
      <SubmitButton plain pendingText="Checking…">Check with Stripe</SubmitButton>
      <FormMessage error={state?.message} success={state?.success} />
    </form>
  );
}

export function RefundForm({ paymentId, max, maxLabel, canStripe }: { paymentId: string; max: string; maxLabel: string; canStripe: boolean }) {
  const [state, action] = useActionState(refund, undefined);
  const v = state?.values ?? {};
  const [method, setMethod] = useState(v.method ?? (canStripe ? "gateway" : "bank_transfer"));
  // The page keeps this mounted after the last refund (max "0.00"), so the answer stays on screen.
  const message = <FormMessage error={state?.message} success={state?.success} />;
  if (max === "0.00") return message;
  return (
    <div className="flex flex-col gap-2">
      {state?.success ? message : null}
      <details className="rounded-md border border-slate-200 p-3" open={Boolean(state?.message || state?.errors)}>
        <summary className="cursor-pointer font-medium">Refund</summary>
        <form action={action} className="mt-3 flex flex-col gap-3" noValidate
          onSubmit={(e) => { if (!confirm("Refund this amount to the customer? This cannot be undone.")) e.preventDefault(); }}>
          <FormMessage error={state?.message} />
          <input type="hidden" name="paymentId" value={paymentId} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Amount (RM)" name="amount" inputMode="decimal" defaultValue={v.amount ?? max} hint={`At most ${maxLabel}`} error={state?.errors?.amount} />
            <div onChange={(e) => { const t = e.target; if (t instanceof HTMLSelectElement) setMethod(t.value); }}>
              <Select label="How" name="method" defaultValue={method}
                options={[...(canStripe ? [["gateway", "Back to the card or account, through Stripe"] as const] : []), ["bank_transfer", "Already paid by bank transfer: record it"] as const]} />
            </div>
            {method === "bank_transfer" ? <Field label="Bank transfer reference" name="bankReference" maxLength={100} defaultValue={v.bankReference} error={state?.errors?.bankReference} /> : null}
            <Field label="Reason" name="reason" maxLength={500} defaultValue={v.reason} hint="For example the case number." error={state?.errors?.reason} />
          </div>
          <div><SubmitButton pendingText="Refunding…">Refund</SubmitButton></div>
        </form>
      </details>
    </div>
  );
}
