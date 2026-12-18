import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/site-header";
import { text } from "@/lib/validate";
import { VerifyEmail } from "./verify";

export const metadata: Metadata = { title: "Confirm your email | EW Travel", referrer: "no-referrer" };

// The link is confirmed by a button press, not on page load, so email scanners that open links cannot use it up.
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const token = text((await searchParams).token);
  return (
    <AuthCard title="Confirm your email">
      {token ? <VerifyEmail token={token} /> : (
        <p className="text-slate-600">This link is not complete. <Link href="/account" className="text-sky-800 underline">Go to your account</Link> to get a new one.</p>
      )}
    </AuthCard>
  );
}
