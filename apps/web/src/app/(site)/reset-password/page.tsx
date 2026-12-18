import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/site-header";
import { text } from "@/lib/validate";
import { ResetPasswordForm } from "./form";

export const metadata: Metadata = { title: "Set a new password | EW Travel", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const token = text((await searchParams).token);
  return (
    <AuthCard title="Set a new password">
      {token ? <ResetPasswordForm token={token} /> : (
        <p className="text-slate-600">This link is not complete. <Link href="/forgot-password" className="text-sky-800 underline">Ask for a new one</Link>.</p>
      )}
    </AuthCard>
  );
}
