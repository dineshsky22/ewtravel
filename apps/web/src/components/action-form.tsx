"use client";
// A form described by a list of fields, for the admin and the organisation pages. The server action returns
// errors and the typed values, so nothing is lost when a field needs fixing.
import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";
import { Field, FormMessage, Select, SubmitButton, TextArea } from "@/components/form";

export type FieldSpec = {
  name: string;
  label: string;
  kind?: "text" | "email" | "date" | "time" | "number" | "textarea" | "select" | "checkboxes" | "checkbox" | "hidden" | "file";
  value?: string;
  options?: readonly (readonly [string, string])[];
  rows?: number;
  hint?: string;
  placeholder?: string;
  /** Takes the whole row in a two-column form. */
  wide?: boolean;
};

type Action = (state: FormState, form: FormData) => Promise<FormState>;

export function ActionForm({ action, fields, submit, pendingText, columns = 1, plain, bare }: {
  action: Action; fields: FieldSpec[]; submit: string; pendingText?: string; columns?: 1 | 2; plain?: boolean; bare?: boolean;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const value = (f: FieldSpec) => state?.values?.[f.name] ?? f.value ?? "";
  const err = (name: string) => state?.errors?.[name];
  return (
    <form action={formAction} noValidate className={bare ? "flex flex-col gap-3" : "flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4"}>
      <FormMessage error={state?.message} success={state?.success} />
      <div className={columns === 2 ? "grid gap-4 sm:grid-cols-2" : "flex flex-col gap-4"}>
        {fields.map((f) => {
          const wide = columns === 2 && (f.wide || f.kind === "textarea" || f.kind === "checkboxes") ? "sm:col-span-2" : "";
          const key = `${f.name}:${value(f)}`;
          switch (f.kind) {
            case "hidden":
              return <input key={f.name} type="hidden" name={f.name} value={f.value ?? ""} />;
            case "textarea":
              return <div key={key} className={wide}><TextArea label={f.label} name={f.name} rows={f.rows ?? 4} defaultValue={value(f)} error={err(f.name)} hint={f.hint} placeholder={f.placeholder} /></div>;
            case "select":
              return <div key={f.name} className={wide}><Select label={f.label} name={f.name} options={f.options ?? []} defaultValue={value(f)} error={err(f.name)} hint={f.hint} /></div>;
            case "checkbox":
              return (
                <div key={key} className={`flex flex-col gap-1 ${wide}`}>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name={f.name} defaultChecked={value(f) === "on"} className="size-4" aria-invalid={err(f.name) ? true : undefined} /> {f.label}
                  </label>
                  {err(f.name) ? <p className="text-sm text-red-700">{err(f.name)}</p> : null}
                </div>
              );
            case "checkboxes": {
              const chosen = new Set(value(f).split(",").filter(Boolean));
              return (
                <fieldset key={key} className={`flex flex-col gap-1.5 ${wide}`} aria-invalid={err(f.name) ? true : undefined}>
                  <legend className="mb-1 text-sm font-medium text-slate-800">{f.label}</legend>
                  <div className="flex flex-wrap gap-x-5 gap-y-2">
                    {(f.options ?? []).map(([v, l]) => (
                      <label key={v} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name={f.name} value={v} defaultChecked={chosen.has(v)} className="size-4" /> {l}
                      </label>
                    ))}
                  </div>
                  {err(f.name) ? <p className="text-sm text-red-700">{err(f.name)}</p> : f.hint ? <p className="text-sm text-slate-500">{f.hint}</p> : null}
                </fieldset>
              );
            }
            case "file":
              return (
                <div key={f.name} className={`flex flex-col gap-1.5 ${wide}`}>
                  <label htmlFor={f.name} className="text-sm font-medium text-slate-800">{f.label}</label>
                  <input id={f.name} type="file" name={f.name} multiple className="text-sm" />
                  {err(f.name) ? <p className="text-sm text-red-700">{err(f.name)}</p> : f.hint ? <p className="text-sm text-slate-500">{f.hint}</p> : null}
                </div>
              );
            default:
              return <div key={key} className={wide}><Field label={f.label} name={f.name} type={f.kind ?? "text"} defaultValue={value(f)} error={err(f.name)} hint={f.hint} placeholder={f.placeholder} /></div>;
          }
        })}
      </div>
      <div><SubmitButton pendingText={pendingText} plain={plain}>{submit}</SubmitButton></div>
    </form>
  );
}
