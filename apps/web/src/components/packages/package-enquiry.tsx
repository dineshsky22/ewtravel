"use client";
import { useActionState, useState } from "react";
import { sendPackageEnquiry } from "@/app/actions/corporate";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/form";
import { makeT, type Locale } from "@/lib/i18n";

export function PackageEnquiryForm({ productId, mode, locale, today, defaults }: {
  productId: string; mode: "quote" | "enquire" | "book_now"; locale: Locale; today: string; defaults: { contactName?: string; email?: string; phone?: string };
}) {
  const t = makeT(locale);
  const [state, submit] = useActionState(sendPackageEnquiry, undefined);
  const [key] = useState(() => crypto.randomUUID());
  const v: Partial<Record<string, string>> = state?.values ?? defaults;
  const e = state?.errors;
  if (state?.reference) {
    return (
      <div role="status" className="rounded-lg bg-emerald-50 p-4 text-emerald-900">
        <p className="font-semibold">{t("Thank you. We received your request.")}</p>
        <p className="mt-1 text-sm">{t("Your reference is")} <strong data-reference>{state.reference}</strong>. {t("We sent a confirmation to {email}.", { email: state.email ?? "" })}</p>
      </div>
    );
  }
  return (
    <form action={submit} className="flex flex-col gap-3" noValidate>
      <FormMessage error={state?.message} />
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="submissionKey" value={key} />
      <div aria-hidden="true" className="hidden"><input name="website" tabIndex={-1} autoComplete="off" /></div>
      <Field label={t("Your name")} name="contactName" autoComplete="name" defaultValue={v.contactName} error={e?.contactName} />
      <Field label={t("Email")} name="email" type="email" autoComplete="email" defaultValue={v.email} error={e?.email} />
      <Field label={t("Phone")} name="phone" type="tel" autoComplete="tel" defaultValue={v.phone} error={e?.phone} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Travel date (optional)")} name="departOn" type="date" min={today} defaultValue={v.departOn} error={e?.departOn} />
        <Field label={t("Travellers")} name="travellers" type="number" min={1} defaultValue={v.travellers ?? "2"} error={e?.travellers} />
      </div>
      <TextArea label={t("Message (optional)")} name="details" rows={3} maxLength={5000} defaultValue={v.details} error={e?.details} />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="consent" className="mt-1 size-4" />
        <span>{t("I agree that EW Travel may use these details to prepare a quotation and contact me about it.")}</span>
      </label>
      {e?.consent ? <p className="text-sm text-red-700">{e.consent}</p> : null}
      <SubmitButton pendingText={t("Sending…")}>{mode === "enquire" ? t("Send enquiry") : t("Request a quotation")}</SubmitButton>
    </form>
  );
}
