"use client";
import { useFormStatus } from "react-dom";

const BOX = "min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base outline-none focus:border-sky-700 focus:ring-2 focus:ring-sky-700/20 aria-invalid:border-red-600";

type Common = { label: string; name: string; error?: string; hint?: string };

function Wrap({ label, name, error, hint, children }: Common & { children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium text-slate-800">{label}</label>
      {children}
      {hint && !error ? <p id={`${name}-hint`} className="text-sm text-slate-500">{hint}</p> : null}
      {error ? <p id={`${name}-error`} className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}

const aria = ({ name, error, hint }: Common) => ({
  "aria-invalid": error ? (true as const) : undefined,
  "aria-describedby": error ? `${name}-error` : hint ? `${name}-hint` : undefined,
});

export function Field({ label, name, error, hint, ...input }: Common & Omit<React.ComponentProps<"input">, "name" | "id" | "className">) {
  const common = { label, name, error, hint };
  return <Wrap {...common}><input id={name} name={name} className={BOX} {...aria(common)} {...input} /></Wrap>;
}

export function TextArea({ label, name, error, hint, ...input }: Common & Omit<React.ComponentProps<"textarea">, "name" | "id" | "className">) {
  const common = { label, name, error, hint };
  return <Wrap {...common}><textarea id={name} name={name} className={BOX} {...aria(common)} {...input} /></Wrap>;
}

export function Select({ label, name, error, hint, options, defaultValue }: Common & { options: readonly (readonly [value: string, label: string])[]; defaultValue?: string }) {
  const common = { label, name, error, hint };
  return (
    <Wrap {...common}>
      {/* The key makes React keep the chosen value after the form is sent back with an error. */}
      <select id={name} name={name} key={defaultValue} defaultValue={defaultValue} className={`${BOX} h-[46px]`} {...aria(common)}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </Wrap>
  );
}

export function SubmitButton({ children, pendingText, name, value, plain }: { children: React.ReactNode; pendingText?: string; name?: string; value?: string; plain?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={plain
        ? "rounded-full border border-slate-300 bg-white px-5 py-2.5 font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
        : "rounded-full bg-sky-900 px-6 py-2.5 font-semibold text-white shadow-md shadow-sky-950/15 transition hover:bg-sky-800 disabled:opacity-60"}
    >
      {pending ? (pendingText ?? "Please wait…") : children}
    </button>
  );
}

export function FormMessage({ error, success }: { error?: string; success?: string }) {
  if (error) return <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>;
  if (success) return <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{success}</p>;
  return null;
}
