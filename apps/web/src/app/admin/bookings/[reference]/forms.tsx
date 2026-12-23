"use client";
import { useActionState } from "react";
import { FormMessage, SubmitButton, TextArea } from "@/components/form";
import type { BookingStatus } from "@/lib/bookings/labels";
import { answerCase, changeBookingStatus, checkFlightTickets, sendToSupplier, updateItem } from "../actions";

export function SupplierButton({ bookingId, unpaid }: { bookingId: string; unpaid: boolean }) {
  const [state, action] = useActionState(sendToSupplier, undefined);
  return (
    <form action={action} className="flex flex-col items-start gap-2"
      onSubmit={(e) => { if (unpaid && !confirm("This booking is not paid. Send it to the supplier anyway?")) e.preventDefault(); }}>
      <FormMessage error={state?.message} success={state?.success} />
      <input type="hidden" name="bookingId" value={bookingId} />
      <SubmitButton pendingText="Sending…">Send to supplier</SubmitButton>
    </form>
  );
}

export function CheckTicketsButton({ itemId }: { itemId: string }) {
  const [state, action] = useActionState(checkFlightTickets, undefined);
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <FormMessage error={state?.message} success={state?.success} />
      <input type="hidden" name="itemId" value={itemId} />
      <SubmitButton plain pendingText="Asking…">Check with the airline</SubmitButton>
    </form>
  );
}

export function ItemForm({ itemId, status, reference, confirmed, flight = false }: { itemId: string; status: string; reference: string; confirmed: boolean; flight?: boolean }) {
  const [state, action] = useActionState(updateItem, undefined);
  // Flights are issued by the airline's answer, so staff can only record that the airline refused.
  const options = flight
    ? [["requested", "Requested"], ["failed", "Failed"]]
    : [...(confirmed ? [] : [["requested", "Requested"]]), ["confirmed", "Confirmed"], ["issued", "Issued (ticket or voucher exists)"], ...(confirmed ? [] : [["failed", "Failed"]])];
  const box = "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm";
  return (
    <form action={action} className="flex flex-col gap-2">
      <FormMessage error={state?.message} success={state?.success} />
      <input type="hidden" name="itemId" value={itemId} />
      <div className="flex flex-wrap gap-2">
        <select name="status" key={status} defaultValue={status} aria-label="Supplier status" className={box}>
          {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <input name="supplierReference" key={reference} defaultValue={reference} placeholder="Supplier reference" aria-label="Supplier reference" maxLength={100} className={box} />
        <SubmitButton plain pendingText="Saving…">Save</SubmitButton>
      </div>
    </form>
  );
}

const ACTIONS: Partial<Record<BookingStatus, string>> = { cancelled: "Cancel booking", failed: "Mark as failed", completed: "Mark as completed", pending: "Open again" };

export function StatusButtons({ bookingId, next }: { bookingId: string; next: BookingStatus[] }) {
  const [state, action] = useActionState(changeBookingStatus, undefined);
  return (
    <div className="flex flex-col gap-2">
      <FormMessage error={state?.message} success={state?.success} />
      <div className="flex flex-wrap gap-2">
        {next.map((s) => (
          <form key={s} action={action} onSubmit={(e) => { if (s === "cancelled" && !confirm("Cancel this booking? The customer is emailed. Cancel it with the supplier too.")) e.preventDefault(); }}>
            <input type="hidden" name="bookingId" value={bookingId} />
            <input type="hidden" name="status" value={s} />
            <SubmitButton plain>{ACTIONS[s]}</SubmitButton>
          </form>
        ))}
      </div>
    </div>
  );
}

export function CaseReply({ caseId, kind, taken }: { caseId: string; kind: "cancellation" | "change"; taken: boolean }) {
  const [state, action] = useActionState(answerCase, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <FormMessage error={state?.message} success={state?.success} />
      <input type="hidden" name="caseId" value={caseId} />
      <TextArea label="Reply to the customer" name="resolution" rows={3} maxLength={2000} defaultValue={state?.values?.resolution}
        hint={kind === "cancellation" ? "Approving also cancels the booking. Cancel it with the supplier too." : "Make the change with the supplier before you approve."} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton name="status" value="approved">Approve</SubmitButton>
        <SubmitButton name="status" value="rejected" plain>Do not approve</SubmitButton>
        {taken ? null : <SubmitButton name="status" value="in_progress" plain>Take this request</SubmitButton>}
      </div>
    </form>
  );
}
