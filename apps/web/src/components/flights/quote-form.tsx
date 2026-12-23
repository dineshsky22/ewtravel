"use client";
import { useActionState } from "react";
import { sendFlightQuote } from "@/app/actions/flights";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/form";

export function QuoteForm({ link }: { link: string }) {
  const [state, submit] = useActionState(sendFlightQuote, undefined);
  const v = state?.values;
  const e = state?.errors;
  return (
    <form action={submit} className="flex flex-col gap-3" noValidate>
      <FormMessage error={state?.message} success={state?.success} />
      <input type="hidden" name="link" value={link} />
      <Field label="Customer's name" name="name" maxLength={120} defaultValue={v?.name} error={e?.name} />
      <Field label="Customer's email" name="email" type="email" defaultValue={v?.email} error={e?.email} />
      <TextArea label="Note (optional)" name="note" rows={2} maxLength={1000} defaultValue={v?.note} error={e?.note} />
      <SubmitButton pendingText="Sending…">Email this fare</SubmitButton>
    </form>
  );
}
