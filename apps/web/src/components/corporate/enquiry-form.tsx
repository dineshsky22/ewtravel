"use client";
import { useActionState, useState } from "react";
import { sendEnquiry } from "@/app/actions/corporate";
import { Field, FormMessage, Select, SubmitButton, TextArea } from "@/components/form";
import { ORGANISATION_TYPES, TRAVEL_TYPES } from "@/lib/corporate/labels";
import { makeT, type Locale } from "@/lib/i18n";

export function EnquiryForm({ locale, today, defaults }: { locale: Locale; today: string; defaults: { contactName?: string; email?: string; phone?: string } }) {
  const t = makeT(locale);
  const [state, submit] = useActionState(sendEnquiry, undefined);
  // One key per filled-in form, so a double click cannot send the request twice.
  const [submissionKey] = useState(() => crypto.randomUUID());
  const v: Partial<Record<string, string>> = state?.values ?? defaults;
  const e = state?.errors;

  if (state?.reference) {
    return (
      <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-6">
        <h3 className="text-xl font-semibold text-emerald-900">{t("Thank you. We received your request.")}</h3>
        <p className="mt-2 text-emerald-900">{t("Your reference is")} <strong data-reference className="font-mono text-lg">{state.reference}</strong></p>
        <p className="mt-2 text-sm text-emerald-800">
          {state.email ? t("We sent a confirmation to {email}. Our corporate team will contact you about your quotation.", { email: state.email }) : null}
        </p>
      </div>
    );
  }

  const options = (list: readonly (readonly [string, string])[]) => [["", t("Choose…")] as const, ...list.map(([value, label]) => [value, t(label)] as const)];
  return (
    <form action={submit} className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0" noValidate>
      <div className="sm:col-span-2"><FormMessage error={state?.message} /></div>
      <input type="hidden" name="submissionKey" value={submissionKey} />
      <div aria-hidden="true" className="hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <Field label={t("Organisation name")} name="organisationName" maxLength={200} autoComplete="organization" defaultValue={v.organisationName} error={e?.organisationName} />
      <Select label={t("Type of organisation")} name="organisationType" options={options(ORGANISATION_TYPES)} defaultValue={v.organisationType ?? ""} error={e?.organisationType} />
      <Field label={t("Your name")} name="contactName" maxLength={120} autoComplete="name" defaultValue={v.contactName} error={e?.contactName} />
      <Field label={t("Job title (optional)")} name="jobTitle" maxLength={120} autoComplete="organization-title" defaultValue={v.jobTitle} error={e?.jobTitle} />
      <Field label={t("Work email")} name="email" type="email" autoComplete="email" defaultValue={v.email} error={e?.email} />
      <Field label={t("Phone")} name="phone" type="tel" autoComplete="tel" placeholder="+60 12-345 6789" defaultValue={v.phone} error={e?.phone} />
      <Select label={t("Kind of travel")} name="travelType" options={options(TRAVEL_TYPES)} defaultValue={v.travelType ?? ""} error={e?.travelType} />
      <Field label={t("Destination")} name="destination" maxLength={200} placeholder={t("For example Tokyo, or Kuching and Miri")} defaultValue={v.destination} error={e?.destination} />
      <Field label={t("Departure date (optional)")} name="departOn" type="date" min={today} defaultValue={v.departOn} error={e?.departOn} />
      <Field label={t("Return date (optional)")} name="returnOn" type="date" min={today} defaultValue={v.returnOn} error={e?.returnOn} />
      <Field label={t("Number of travellers")} name="travellers" type="number" inputMode="numeric" min={1} max={9999} defaultValue={v.travellers} error={e?.travellers} />
      <div className="sm:col-span-2">
        <TextArea
          label={t("About the trip")}
          name="details"
          rows={5}
          maxLength={5000}
          hint={t("Purpose, flights, hotels, transport, meeting rooms, budget, and anything else we should know.")}
          defaultValue={v.details}
          error={e?.details}
        />
      </div>
      <div className="sm:col-span-2">
        <Field
          label={t("Documents (optional)")}
          name="documents"
          type="file"
          multiple
          accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx"
          hint={state?.errors ? t("Choose your files again before sending.") : t("For example a traveller list, programme or tender document. Up to 5 files: PDF, JPG, PNG, Word or Excel, 10 MB each.")}
          error={e?.documents}
        />
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label className="flex items-start gap-2 text-sm text-slate-800">
          <input type="checkbox" name="consent" className="mt-1 size-4" aria-invalid={e?.consent ? true : undefined} aria-describedby={e?.consent ? "consent-error" : undefined} />
          <span>{t("I agree that EW Travel may use these details to prepare a quotation and contact me about it.")}</span>
        </label>
        {e?.consent ? <p id="consent-error" className="text-sm text-red-700">{e.consent}</p> : null}
      </div>
      <div className="sm:col-span-2"><SubmitButton pendingText={t("Sending…")}>{t("Request a quotation")}</SubmitButton></div>
    </form>
  );
}
