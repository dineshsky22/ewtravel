"use client";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/form";
import { SECTIONS, SOCIAL, TEXTS } from "@/lib/content/definitions";
import { saveWebsiteSettings } from "../actions";

export function SettingsForm({ initial }: { initial: Record<string, string> }) {
  const [state, action] = useActionState(saveWebsiteSettings, undefined);
  const v = state?.values ?? initial;
  const e = state?.errors;
  const card = "flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6";
  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      <section className={card}>
        <h2 className="text-lg font-semibold">Sections</h2>
        <p className="text-sm text-slate-600">Choose which sections show under the search panel, and in what order. A section with nothing published stays hidden.</p>
        {SECTIONS.map((s) => (
          <div key={s.key} className="flex items-center gap-3 text-sm">
            <input type="number" name={`order.${s.key}`} min="1" max="99" key={v[`order.${s.key}`]} defaultValue={v[`order.${s.key}`]} aria-label={`Order of ${s.label}`} className="w-16 rounded-md border border-slate-300 px-2 py-1" />
            <label className="flex items-center gap-2">
              <input type="checkbox" name={`show.${s.key}`} key={v[`show.${s.key}`] ?? "off"} defaultChecked={v[`show.${s.key}`] === "on"} /> {s.label}
            </label>
          </div>
        ))}
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold">Texts</h2>
        <p className="text-sm text-slate-600">English on the left, Bahasa Malaysia on the right. An empty box goes back to the standard text.</p>
        {Object.entries(TEXTS).map(([key, info]) => (
          <div key={key} className="grid gap-4 md:grid-cols-2">
            {(["en", "ms"] as const).map((lang) => {
              const name = `${key}.${lang}`;
              return <TextArea key={lang} label={lang === "en" ? info.label : `${info.label} (BM)`} name={name} rows={info[lang].length > 60 ? 3 : 1} maxLength={300} defaultValue={v[name]} error={e?.[name]} />;
            })}
          </div>
        ))}
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold">Social links</h2>
        {Object.entries(SOCIAL).map(([key, name]) => <Field key={key} label={name} name={`social.${key}`} type="url" defaultValue={v[`social.${key}`]} error={e?.[`social.${key}`]} hint={key === "whatsapp" ? "For example https://wa.me/ and the number." : undefined} />)}
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold">Search engines (SEO)</h2>
        <Field label="Homepage title (English)" name="seo.titleEn" maxLength={70} defaultValue={v["seo.titleEn"]} error={e?.["seo.titleEn"]} />
        <Field label="Homepage title (Bahasa Malaysia)" name="seo.titleMs" maxLength={70} defaultValue={v["seo.titleMs"]} error={e?.["seo.titleMs"]} />
        <TextArea label="Homepage description (English)" name="seo.descriptionEn" rows={2} maxLength={200} defaultValue={v["seo.descriptionEn"]} error={e?.["seo.descriptionEn"]} />
        <TextArea label="Homepage description (Bahasa Malaysia)" name="seo.descriptionMs" rows={2} maxLength={200} defaultValue={v["seo.descriptionMs"]} error={e?.["seo.descriptionMs"]} />
      </section>
      <section className={card}>
        <h2 className="text-lg font-semibold">Analytics</h2>
        <Field label="Google Analytics measurement ID" name="ga4" defaultValue={v.ga4} error={e?.ga4} hint="For example G-ABC1234567. Visitors are asked first. Empty turns analytics off." />
      </section>
      <FormMessage error={state?.message} success={state?.success} />
      <div><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
    </form>
  );
}
