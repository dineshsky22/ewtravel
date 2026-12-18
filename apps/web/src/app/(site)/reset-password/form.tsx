"use client";
import Link from "next/link";
import { useActionState } from "react";
import { setNewPassword } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { PASSWORD_MIN } from "@/lib/validate";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(setNewPassword, undefined);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage error={state?.message} />
      {state?.message ? <Link href="/forgot-password" className="text-sm text-sky-800 underline">Ask for a new link</Link> : null}
      <input type="hidden" name="token" value={token} />
      <Field label="New password" name="password" type="password" autoComplete="new-password" required error={state?.errors?.password} hint={`At least ${PASSWORD_MIN} characters.`} />
      <Field label="Type it again" name="confirm" type="password" autoComplete="new-password" required error={state?.errors?.confirm} />
      <SubmitButton pendingText="Saving…">Save password</SubmitButton>
    </form>
  );
}
