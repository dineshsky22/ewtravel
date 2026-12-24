"use client";
import { useActionState } from "react";
import { Field, FormMessage, Select, SubmitButton, TextArea } from "@/components/form";
import { addCountry, saveCountry, saveMission, saveNumber, saveSupportLine } from "./actions";

type V = Record<string, string | null | undefined>;
const box = "flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4";

export function AddCountryForm({ countries }: { countries: readonly (readonly [string, string])[] }) {
  const [state, action] = useActionState(addCountry, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4">
      <div className="min-w-64"><Select label="Add a country" name="code" options={[["", "Choose a country"], ...countries]} error={state?.errors?.code} /></div>
      <SubmitButton pendingText="Adding…">Add country</SubmitButton>
    </form>
  );
}

export function SupportForm({ initial }: { initial: V }) {
  const [state, action] = useActionState(saveSupportLine, undefined);
  const v = state?.values ?? initial;
  const e = state?.errors;
  return (
    <form action={action} className={box} noValidate>
      <h2 className="font-semibold">EW Travel support line</h2>
      <p className="text-sm text-slate-600">Shown on the SOS page and in the app, apart from the official services. Leave the numbers empty to hide them.</p>
      <FormMessage error={state?.message} success={state?.success} />
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Phone" name="phone" defaultValue={v.phone ?? ""} error={e?.phone} />
        <Field label="WhatsApp" name="whatsapp" defaultValue={v.whatsapp ?? ""} error={e?.whatsapp} />
        <Field label="Email" name="email" type="email" defaultValue={v.email ?? ""} error={e?.email} />
        <Field label="Hours" name="hours" defaultValue={v.hours ?? ""} hint="For example 24 hours, every day" />
      </div>
      <div><SubmitButton pendingText="Saving…">Save support line</SubmitButton></div>
    </form>
  );
}

export function CountryForm({ code, initial }: { code: string; initial: { safetyInfo: string; safetyInfoMs: string; isPublished: boolean } }) {
  const [state, action] = useActionState(saveCountry, undefined);
  return (
    <form action={action} className={box}>
      <input type="hidden" name="code" value={code} />
      <FormMessage error={state?.message} success={state?.success} />
      <div className="grid gap-4 md:grid-cols-2">
        <TextArea label="Safety information (English)" name="safetyInfo" rows={6} maxLength={4000} defaultValue={initial.safetyInfo} hint="One point per line." />
        <TextArea label="Safety information (Bahasa Malaysia)" name="safetyInfoMs" rows={6} maxLength={4000} defaultValue={initial.safetyInfoMs} hint="Empty shows the English text." />
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPublished" defaultChecked={initial.isPublished} /> Show this country on the SOS page (only its published numbers appear)</label>
      <div><SubmitButton pendingText="Saving…">Save country</SubmitButton></div>
    </form>
  );
}

function SourceFields({ v, e, today }: { v: V; e?: Partial<Record<string, string>>; today: string }) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-md border border-slate-200 p-3">
      <legend className="px-1 text-sm font-medium">Official source</legend>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Source" name="sourceName" defaultValue={v.sourceName ?? ""} error={e?.sourceName} hint="For example Royal Malaysia Police" />
        <Field label="Official page" name="sourceUrl" defaultValue={v.sourceUrl ?? ""} error={e?.sourceUrl} hint="https://…" />
        <Field label="Checked on" name="verifiedOn" type="date" max={today} defaultValue={v.verifiedOn ?? ""} error={e?.verifiedOn} />
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isPublished" defaultChecked={v.isPublished === "on" || v.isPublished === "true"} /> Publish. Only do this after checking the number on the official page.</label>
    </fieldset>
  );
}

export function NumberForm({ code, id, initial, today, services }: { code: string; id: string; initial: V; today: string; services: readonly (readonly [string, string])[] }) {
  const [state, action] = useActionState(saveNumber, undefined);
  const v = state?.values ?? initial;
  const e = state?.errors;
  return (
    <form action={action} className={box} noValidate>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="id" value={id} />
      <FormMessage error={state?.message} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Select label="Service" name="service" options={services} defaultValue={v.service ?? "general"} error={e?.service} />
        <Field label="Name shown" name="label" maxLength={100} defaultValue={v.label ?? ""} hint="Empty uses the service name" />
        <Field label="Number" name="number" defaultValue={v.number ?? ""} error={e?.number} />
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field label="Note (optional)" name="note" maxLength={300} defaultValue={v.note ?? ""} hint="For example: free from any phone, English spoken" />
        <Field label="Order" name="sortOrder" inputMode="numeric" defaultValue={v.sortOrder ?? "0"} />
      </div>
      <SourceFields v={v} e={e} today={today} />
      <div><SubmitButton pendingText="Saving…">Save number</SubmitButton></div>
    </form>
  );
}

export function EmbassyForm({ code, id, initial, today }: { code: string; id: string; initial: V; today: string }) {
  const [state, action] = useActionState(saveMission, undefined);
  const v = state?.values ?? initial;
  const e = state?.errors;
  return (
    <form action={action} className={box} noValidate>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="id" value={id} />
      <FormMessage error={state?.message} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" maxLength={200} defaultValue={v.name ?? ""} error={e?.name} hint="For example Embassy of Malaysia" />
        <Field label="City" name="city" maxLength={100} defaultValue={v.city ?? ""} error={e?.city} />
      </div>
      <TextArea label="Address" name="address" rows={2} maxLength={400} defaultValue={v.address ?? ""} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Phone" name="phone" defaultValue={v.phone ?? ""} error={e?.phone} />
        <Field label="Emergency phone (after hours)" name="emergencyPhone" defaultValue={v.emergencyPhone ?? ""} error={e?.emergencyPhone} />
        <Field label="Email" name="email" type="email" defaultValue={v.email ?? ""} error={e?.email} />
        <Field label="Website" name="website" defaultValue={v.website ?? ""} error={e?.website} />
      </div>
      <SourceFields v={v} e={e} today={today} />
      <div><SubmitButton pendingText="Saving…">Save embassy</SubmitButton></div>
    </form>
  );
}
