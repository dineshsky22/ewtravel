"use client";
import { useActionState } from "react";
import { signUp } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { PASSWORD_MIN } from "@/lib/validate";

export function SignUpForm({ next }: { next: string }) {
  const [state, action] = useActionState(signUp, undefined);
  const v = state?.values;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage error={state?.message} />
      <input type="hidden" name="next" value={next} />
      <Field label="Full name" name="fullName" autoComplete="name" required maxLength={120} defaultValue={v?.fullName} error={state?.errors?.fullName} hint="As shown on your passport or IC." />
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={v?.email} error={state?.errors?.email} />
      <Field label="Mobile number (optional)" name="phone" type="tel" autoComplete="tel" defaultValue={v?.phone} error={state?.errors?.phone} hint="For booking updates, for example +60 12-345 6789." />
      <Field label="Password" name="password" type="password" autoComplete="new-password" required error={state?.errors?.password} hint={`At least ${PASSWORD_MIN} characters.`} />
      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" name="terms" className="mt-1" aria-invalid={state?.errors?.terms ? true : undefined} />
          <span>I agree to the terms and conditions and the privacy policy.</span>
        </label>
        {state?.errors?.terms ? <p className="text-sm text-red-700">{state.errors.terms}</p> : null}
      </div>
      <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
    </form>
  );
}
