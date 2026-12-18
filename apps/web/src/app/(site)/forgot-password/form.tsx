"use client";
import { useActionState } from "react";
import { forgotPassword } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPassword, undefined);
  if (state?.success) return <FormMessage success={state.success} />;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} error={state?.errors?.email} />
      <SubmitButton pendingText="Sending…">Send reset link</SubmitButton>
    </form>
  );
}
