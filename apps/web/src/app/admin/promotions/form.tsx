"use client";
import { useActionState } from "react";
import { Field, FormMessage, Select, SubmitButton } from "@/components/form";
import { addPromotion } from "./actions";

export function PromotionForm({ today }: { today: string }) {
  const [state, action] = useActionState(addPromotion, undefined);
  const v = state?.values;
  const e = state?.errors;
  return (
    <form action={action} className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4" noValidate>
      <FormMessage error={state?.message} success={state?.success} />
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <Field label="Code" name="code" maxLength={20} defaultValue={v?.code} error={e?.code} hint="Customers type this. Any case." />
        <Field label="What it is for" name="description" maxLength={200} defaultValue={v?.description} error={e?.description} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Select label="Discount" name="kind" options={[["percent", "Percent off"], ["amount", "Amount off (RM)"]]} defaultValue={v?.kind} />
        <Field label="Value" name="value" inputMode="decimal" defaultValue={v?.value} error={e?.value} hint="10 for 10%, or 50.00 for RM 50." />
        <Select label="For" name="productType" defaultValue={v?.productType}
          options={[["", "Every booking"], ["flight", "Flights"], ["hotel", "Hotels"], ["package", "Packages"], ["activity", "Activities"], ["transport", "Transport"]]} />
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="First day" name="startsOn" type="date" defaultValue={v?.startsOn ?? today} error={e?.startsOn} />
        <Field label="Last day" name="endsOn" type="date" defaultValue={v?.endsOn} error={e?.endsOn} />
        <Field label="Minimum total, RM (optional)" name="minSpend" inputMode="decimal" defaultValue={v?.minSpend} error={e?.minSpend} />
        <Field label="Use limit (optional)" name="maxUses" inputMode="numeric" defaultValue={v?.maxUses} error={e?.maxUses} />
      </div>
      <div><SubmitButton pendingText="Saving…">Create promotion</SubmitButton></div>
    </form>
  );
}
