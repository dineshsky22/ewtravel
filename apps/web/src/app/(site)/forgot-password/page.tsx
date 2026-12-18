import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/site-header";
import { ForgotPasswordForm } from "./form";

export const metadata: Metadata = { title: "Reset your password | EW Travel" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard title="Reset your password">
      <p className="mb-6 text-slate-600">Enter the email you signed up with. We will send you a link to set a new password.</p>
      <ForgotPasswordForm />
      <p className="mt-6 text-sm"><Link href="/login" className="text-sky-800 underline">Back to log in</Link></p>
    </AuthCard>
  );
}
