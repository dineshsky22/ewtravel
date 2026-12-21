"use client";
import { useActionState } from "react";
import { requestCase } from "@/app/actions/booking";
import { FormMessage, Select, SubmitButton, TextArea } from "@/components/form";

export function CaseForm({ reference }: { reference: string }) {
  const [state, action] = useActionState(requestCase, undefined);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage error={state?.message} success={state?.success} />
      <input type="hidden" name="reference" value={reference} />
      <Select label="What do you need?" name="kind" defaultValue={state?.values?.kind ?? "change"} options={[["change", "Change my booking"], ["cancellation", "Cancel my booking"]]} />
      <TextArea label="Details" name="message" rows={4} maxLength={2000} defaultValue={state?.values?.message} error={state?.errors?.message} />
      <div><SubmitButton pendingText="Sending…">Send request</SubmitButton></div>
    </form>
  );
}
