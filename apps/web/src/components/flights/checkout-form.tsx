"use client";
// The flight traveller form: one block per traveller, extras, contact, promotion code and the total.
// The total here is a preview; the server works it out again from the airline's price before saving.
import { useActionState, useState, useTransition } from "react";
import type { FormState } from "@/app/actions/auth";
import { bookFlight, previewPromotion, type PromotionPreview } from "@/app/actions/flights";
import { Field, FormMessage, Select, SubmitButton } from "@/components/form";
import { formatMoney } from "@/lib/money";
import type { Extra } from "@/lib/flights/types";

type PassengerType = "adult" | "child" | "infant";
const TYPE_NAME: Record<PassengerType, string> = { adult: "Adult, 12+", child: "Child, 2 to 11", infant: "Infant, under 2 (on an adult's lap)" };
const TITLE_OPTIONS: Record<PassengerType, readonly string[]> = { adult: ["Mr", "Ms", "Mrs"], child: ["Mstr", "Miss"], infant: ["Mstr", "Miss"] };

type Props = {
  hidden: Record<string, string>;
  types: PassengerType[];
  extras: Extra[];
  fareTotal: number;
  currency: string;
  needsPassport: boolean;
  countries: readonly (readonly [string, string])[];
  contact: { name: string; email: string; phone: string };
  submissionKey: string;
};

export function FlightCheckoutForm({ hidden, types, extras, fareTotal, currency, needsPassport, countries, contact, submissionKey }: Props) {
  const [state, submit] = useActionState<FormState, FormData>(bookFlight, undefined);
  const v = state?.values;
  const e = state?.errors;
  const seen = Number(v?.seen ?? fareTotal);
  const [chosen, setChosen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(types.flatMap((_, i) => extras.map((x) => [`p${i}.extra.${x.code}`, v?.[`p${i}.extra.${x.code}`] === "on"]))));
  const [code, setCode] = useState(v?.promotionCode ?? "");
  const [promo, setPromo] = useState<PromotionPreview | null>(null);
  const [checking, startCheck] = useTransition();

  const extrasSum = types.reduce((sum, _, i) => sum + extras.reduce((s, x) => s + (chosen[`p${i}.extra.${x.code}`] ? x.amount : 0), 0), 0);
  const subtotal = seen + extrasSum;
  // A code's discount depends on the subtotal, so it is checked again when extras change.
  const discount = promo?.ok ? Math.min(promo.discount, subtotal) : 0;
  const money = (sen: number) => formatMoney(sen, currency);

  function applyCode(next = code) {
    if (!next.trim()) return setPromo(null);
    startCheck(async () => setPromo(await previewPromotion(next, subtotal)));
  }

  return (
    <form action={submit} className="flex flex-col gap-6" noValidate>
      <FormMessage error={state?.message} />
      {Object.entries({ ...hidden, seen: String(seen), submissionKey }).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}

      {types.map((type, i) => {
        const f = (name: string) => `p${i}.${name}`;
        return (
          <fieldset key={i} className="rounded-xl border border-slate-200 p-5">
            <legend className="px-1 text-lg font-semibold">Traveller {i + 1} <span className="text-sm font-normal text-slate-500">({TYPE_NAME[type]})</span></legend>
            <p className="mb-4 text-sm text-slate-600">Names exactly as on the passport{needsPassport ? "" : " or MyKad"}, in English letters.</p>
            <div className="grid gap-4 sm:grid-cols-[7rem_1fr_1fr]">
              <Select label="Title" name={f("title")} options={TITLE_OPTIONS[type].map((t) => [t, t] as const)} defaultValue={v?.[f("title")]} error={e?.[f("title")]} />
              <Field label="Given names" name={f("givenNames")} autoComplete={i === 0 ? "given-name" : "off"} maxLength={49} defaultValue={v?.[f("givenNames")]} error={e?.[f("givenNames")]} />
              <Field label="Surname" name={f("surname")} autoComplete={i === 0 ? "family-name" : "off"} maxLength={49} defaultValue={v?.[f("surname")]} error={e?.[f("surname")]} />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Select label="Gender" name={f("gender")} options={[["", "Choose"], ["female", "Female"], ["male", "Male"]]} defaultValue={v?.[f("gender")] ?? ""} error={e?.[f("gender")]} />
              <Field label="Date of birth" name={f("dateOfBirth")} type="date" defaultValue={v?.[f("dateOfBirth")]} error={e?.[f("dateOfBirth")]} />
              <Select label="Nationality" name={f("nationality")} options={[["", "Choose"], ...countries]} defaultValue={v?.[f("nationality")] ?? "MY"} error={e?.[f("nationality")]} />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label={needsPassport ? "Passport number" : "Passport number (optional for flights inside Malaysia)"} name={f("passportNumber")} autoComplete="off" maxLength={20}
                spellCheck={false} defaultValue={v?.[f("passportNumber")]} error={e?.[f("passportNumber")]} />
              <Field label={needsPassport ? "Passport expiry date" : "Passport expiry date (optional)"} name={f("passportExpiresOn")} type="date"
                defaultValue={v?.[f("passportExpiresOn")]} error={e?.[f("passportExpiresOn")]} hint="Valid for at least 6 months after your last flight." />
            </div>
            {extras.some((x) => type !== "infant" || x.infants) ? (
              <fieldset className="mt-4">
                <legend className="text-sm font-medium text-slate-800">Extras for this traveller</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {extras.filter((x) => type !== "infant" || x.infants).map((x) => {
                    const name = `p${i}.extra.${x.code}`;
                    return (
                      <label key={x.code} className="flex items-start gap-3 rounded-md border border-slate-200 p-3 text-sm has-checked:border-sky-700 has-checked:bg-sky-50">
                        <input type="checkbox" name={name} checked={!!chosen[name]} onChange={(ev) => { setChosen({ ...chosen, [name]: ev.target.checked }); setPromo(null); }} className="mt-1 accent-sky-700" />
                        <span><span className="font-medium">{x.name}</span> <span className="tabular-nums">+{money(x.amount)}</span><span className="block text-slate-500">{x.description}</span></span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}
          </fieldset>
        );
      })}

      <fieldset className="rounded-xl border border-slate-200 p-5">
        <legend className="px-1 text-lg font-semibold">Contact</legend>
        <p className="mb-4 text-sm text-slate-600">We send the e-ticket here, and the airline uses the mobile number if a flight changes.</p>
        <Field label="Full name" name="contactName" autoComplete="name" maxLength={120} defaultValue={v?.contactName ?? contact.name} error={e?.contactName} />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Email" name="contactEmail" type="email" autoComplete="email" defaultValue={v?.contactEmail ?? contact.email} error={e?.contactEmail} />
          <Field label="Mobile number" name="contactPhone" type="tel" autoComplete="tel" defaultValue={v?.contactPhone ?? contact.phone} error={e?.contactPhone} />
        </div>
      </fieldset>

      <section className="rounded-xl border border-slate-200 p-5" aria-labelledby="summary-h">
        <h2 id="summary-h" className="text-lg font-semibold">Summary</h2>
        <div className="mt-3 flex items-end gap-2">
          <div className="flex-1">
            <Field label="Promotion code (optional)" name="promotionCode" autoComplete="off" maxLength={40} value={code}
              onChange={(ev) => { setCode(ev.target.value); setPromo(null); }} error={e?.promotionCode ?? (promo && !promo.ok ? promo.error : undefined)} />
          </div>
          <button type="button" onClick={() => applyCode()} disabled={checking || !code.trim()}
            className="mb-[1px] h-[42px] self-end rounded-md border border-slate-300 px-4 font-medium hover:bg-slate-50 disabled:opacity-60">
            {checking ? "Checking…" : "Apply"}
          </button>
        </div>
        {promo?.ok ? <p className="mt-2 text-sm text-emerald-700" role="status">{promo.label}</p> : null}
        <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-1 text-sm">
          <dt>Fare for all travellers, taxes included</dt><dd className="text-right tabular-nums">{money(seen)}</dd>
          {extrasSum ? <><dt>Extras</dt><dd className="text-right tabular-nums">{money(extrasSum)}</dd></> : null}
          {discount ? <><dt>Promotion</dt><dd className="text-right tabular-nums text-emerald-700">−{money(discount)}</dd></> : null}
          <dt className="border-t border-slate-200 pt-2 text-base font-bold">Total</dt>
          <dd className="border-t border-slate-200 pt-2 text-right text-base font-bold tabular-nums" aria-live="polite">{money(subtotal - discount)}</dd>
        </dl>
        <label className="mt-4 flex items-start gap-3 text-sm">
          <input type="checkbox" name="agree" defaultChecked={v?.agree === "on"} aria-invalid={e?.agree ? true : undefined} aria-describedby={e?.agree ? "agree-error" : undefined} className="mt-1 accent-sky-700" />
          <span>The names match the passports, and I accept the fare rules shown on this page.</span>
        </label>
        {e?.agree ? <p id="agree-error" className="mt-1 text-sm text-red-700">{e.agree}</p> : null}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">Next you pay by card, FPX or GrabPay. The airline then issues your e-ticket.</p>
          <SubmitButton pendingText="Saving…">Continue to payment</SubmitButton>
        </div>
      </section>
    </form>
  );
}
