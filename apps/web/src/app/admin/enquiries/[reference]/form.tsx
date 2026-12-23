"use client";
import { useActionState } from "react";
import { FormMessage, Select, SubmitButton, TextArea } from "@/components/form";
import { ENQUIRY_STATUSES } from "@/lib/corporate/labels";
import { saveEnquiry } from "../actions";

export function EnquiryStatusForm({ reference, status, staffNote }: { reference: string; status: string; staffNote: string }) {
  const [state, action] = useActionState(saveEnquiry, undefined);
  return (
    <form action={action} className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4" noValidate>
      <FormMessage error={state?.message} success={state?.success} />
      <input type="hidden" name="reference" value={reference} />
      <Select label="Status" name="status" options={ENQUIRY_STATUSES} defaultValue={status} error={state?.errors?.status} />
      <TextArea label="Staff note (not shown to the customer)" name="staffNote" rows={4} maxLength={4000} defaultValue={state?.values?.staffNote ?? staffNote} error={state?.errors?.staffNote} />
      <div><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
    </form>
  );
}
