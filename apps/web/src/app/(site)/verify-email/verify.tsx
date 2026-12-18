"use client";
import Link from "next/link";
import { useActionState } from "react";
import { confirmEmail } from "@/app/actions/auth";
import { FormMessage, SubmitButton } from "@/components/form";

export function VerifyEmail({ token }: { token: string }) {
  const [state, action] = useActionState(confirmEmail, undefined);
  if (state?.success) {
    return (
      <div className="flex flex-col gap-4">
        <FormMessage success={state.success} />
        <Link href="/account" className="text-sky-800 underline">Go to your account</Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      <FormMessage error={state?.message} />
      <input type="hidden" name="token" value={token} />
      <SubmitButton pendingText="Confirming…">Confirm my email</SubmitButton>
    </form>
  );
}
