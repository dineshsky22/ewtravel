"use client";
import { useActionState } from "react";
import { resendVerification, updatePassword, updateProfile } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { PASSWORD_MIN } from "@/lib/validate";

export function ProfileForm(props: { fullName: string; phone: string; locale: string }) {
  const [state, action] = useActionState(updateProfile, undefined);
  const v = state?.values ?? props;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage success={state?.success} />
      <Field label="Full name" name="fullName" autoComplete="name" required maxLength={120} defaultValue={v.fullName} error={state?.errors?.fullName} />
      <Field label="Mobile number" name="phone" type="tel" autoComplete="tel" defaultValue={v.phone} error={state?.errors?.phone} />
      <div className="flex flex-col gap-1">
        <label htmlFor="locale" className="text-sm font-medium text-slate-800">Language</label>
        <select id="locale" name="locale" defaultValue={v.locale} className="rounded-md border border-slate-300 px-3 py-2">
          <option value="en">English</option>
          <option value="ms">Bahasa Melayu</option>
        </select>
      </div>
      <SubmitButton pendingText="Saving…">Save</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(updatePassword, undefined);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate key={state?.success}>
      <FormMessage success={state?.success} />
      <Field label="Current password" name="current" type="password" autoComplete="current-password" required error={state?.errors?.current} />
      <Field label="New password" name="password" type="password" autoComplete="new-password" required error={state?.errors?.password} hint={`At least ${PASSWORD_MIN} characters.`} />
      <Field label="Type it again" name="confirm" type="password" autoComplete="new-password" required error={state?.errors?.confirm} />
      <SubmitButton pendingText="Saving…">Change password</SubmitButton>
    </form>
  );
}

export function ResendVerification() {
  const [state, action] = useActionState(resendVerification, undefined);
  if (state?.success) return <p className="mt-2 text-sm text-amber-900">{state.success}</p>;
  return (
    <form action={action} className="mt-2">
      <button type="submit" className="text-sm text-amber-900 underline">Send the link again</button>
    </form>
  );
}
