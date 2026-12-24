"use client";
// Guest details for each room, contact, special requests, how to pay and a promotion code.
import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";
import { bookHotel } from "@/app/actions/hotels";
import { Field, FormMessage, Select, SubmitButton, TextArea } from "@/components/form";
import { formatMoney } from "@/lib/money";

type Props = {
  hidden: Record<string, string>;
  rooms: { label: string }[];
  total: number;
  currency: string;
  choices: { full: boolean; deposit: { percent: number; balanceDueOn: string } | null; hotel: boolean };
  policy: string;
  contact: { name: string; email: string; phone: string };
  submissionKey: string;
};

const TITLES = [["", "Title"], ["Mr", "Mr"], ["Ms", "Ms"], ["Mrs", "Mrs"]] as const;

export function HotelCheckoutForm({ hidden, rooms, total, currency, choices, policy, contact, submissionKey }: Props) {
  const [state, submit] = useActionState<FormState, FormData>(bookHotel, undefined);
  const v = state?.values;
  const e = state?.errors;
  const seen = Number(v?.seen ?? total);
  const pay = v?.payChoice || "full";
  const option = (value: string, title: string, text: string) => (
    <label key={value} className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 has-checked:border-sky-700 has-checked:bg-sky-50">
      <input type="radio" name="payChoice" value={value} defaultChecked={pay === value} className="mt-1" />
      <span><span className="block font-medium">{title}</span><span className="block text-sm text-slate-600">{text}</span></span>
    </label>
  );
  return (
    <form action={submit} className="flex flex-col gap-6" noValidate>
      <FormMessage error={state?.message} />
      {Object.entries(hidden).map(([k, val]) => <input key={k} type="hidden" name={k} value={val} />)}
      <input type="hidden" name="seen" value={seen} />
      <input type="hidden" name="submissionKey" value={submissionKey} />

      {rooms.map((r, k) => {
        const i = k + 1;
        return (
          <fieldset key={i} className="rounded-xl border border-slate-200 p-5">
            <legend className="px-1 font-semibold">Room {i}: {r.label}</legend>
            <p className="mb-3 text-sm text-slate-600">The guest checking in, as on their ID.</p>
            <div className="grid gap-3 sm:grid-cols-[8rem_1fr_1fr]">
              <Select label="Title" name={`title${i}`} options={TITLES} defaultValue={v?.[`title${i}`] ?? ""} error={e?.[`title${i}`]} />
              <Field label="First name" name={`given${i}`} autoComplete={k === 0 ? "given-name" : "off"} maxLength={60} defaultValue={v?.[`given${i}`]} error={e?.[`given${i}`]} />
              <Field label="Last name" name={`surname${i}`} autoComplete={k === 0 ? "family-name" : "off"} maxLength={60} defaultValue={v?.[`surname${i}`]} error={e?.[`surname${i}`]} />
            </div>
          </fieldset>
        );
      })}

      <fieldset className="rounded-xl border border-slate-200 p-5">
        <legend className="px-1 font-semibold">Contact</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name" name="contactName" autoComplete="name" defaultValue={v?.contactName ?? contact.name} error={e?.contactName} />
          <Field label="Email" name="contactEmail" type="email" autoComplete="email" defaultValue={v?.contactEmail ?? contact.email} error={e?.contactEmail} />
          <Field label="Phone" name="contactPhone" type="tel" autoComplete="tel" defaultValue={v?.contactPhone ?? contact.phone} error={e?.contactPhone} />
        </div>
        <div className="mt-3">
          <TextArea label="Special requests (optional)" name="specialRequests" rows={2} maxLength={1000} hint="For example a late arrival or a quiet room. The hotel tries but cannot promise." defaultValue={v?.specialRequests} error={e?.specialRequests} />
        </div>
      </fieldset>

      <fieldset className="rounded-xl border border-slate-200 p-5">
        <legend className="px-1 font-semibold">How do you want to pay?</legend>
        <div className="flex flex-col gap-2" data-pay-choices>
          {option("full", `Pay ${formatMoney(seen, currency)} now`, "Card, FPX online banking or e-wallet. The rooms are booked as soon as you pay.")}
          {choices.deposit ? option("deposit", `Pay a ${choices.deposit.percent}% deposit now`, `About ${formatMoney(Math.round((seen * choices.deposit.percent) / 100), currency)} now, the balance by ${choices.deposit.balanceDueOn}.`) : null}
          {choices.hotel ? option("hotel", "Pay at the hotel", "Nothing is taken now. You pay the hotel when you check in.") : null}
        </div>
        {e?.payChoice ? <p className="mt-2 text-sm text-red-700">{e.payChoice}</p> : null}
        {!choices.hotel ? <p className="mt-2 text-sm text-slate-600">A deposit and paying at the hotel are offered only when every room can be cancelled for free.</p> : null}
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field label="Promotion code (optional)" name="promotionCode" maxLength={40} defaultValue={v?.promotionCode} error={e?.promotionCode} hint="Checked when you book. Not for paying at the hotel." />
      </div>

      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="agree" className="mt-1 size-4" aria-invalid={e?.agree ? true : undefined} />
          <span>I accept the booking terms and this cancellation policy: {policy}</span>
        </label>
        {e?.agree ? <p className="text-sm text-red-700">{e.agree}</p> : null}
      </div>
      <div><SubmitButton pendingText="Booking…">Book the rooms</SubmitButton></div>
    </form>
  );
}
