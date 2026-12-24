"use client";
import { useActionState } from "react";
import { cancelHotel } from "@/app/actions/hotels";
import { FormMessage, SubmitButton } from "@/components/form";

export function CancelHotelForm({ reference, until, refund }: { reference: string; until: string; refund: string | null }) {
  const [state, action] = useActionState(cancelHotel, undefined);
  return (
    <form action={action} onSubmit={(e) => { if (!confirm("Cancel this hotel booking? This cannot be undone.")) e.preventDefault(); }} className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
      <FormMessage error={state?.message} />
      <input type="hidden" name="reference" value={reference} />
      <h2 className="text-lg font-semibold">Free cancellation until {until}</h2>
      <p className="text-sm text-slate-700">{refund ? `Cancel now and we refund ${refund}.` : "Cancel now at no cost."}</p>
      <div><SubmitButton plain pendingText="Cancelling…">Cancel booking for free</SubmitButton></div>
    </form>
  );
}
