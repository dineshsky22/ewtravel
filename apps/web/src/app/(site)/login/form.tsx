"use client";
import Link from "next/link";
import { useActionState } from "react";
import { logIn } from "@/app/actions/auth";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(logIn, undefined);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormMessage error={state?.message} />
      <input type="hidden" name="next" value={next} />
      <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} error={state?.errors?.email} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required error={state?.errors?.password} />
      <Link href="/forgot-password" className="-mt-2 self-end text-sm text-sky-800 underline">Forgot your password?</Link>
      <SubmitButton pendingText="Logging in…">Log in</SubmitButton>
    </form>
  );
}
