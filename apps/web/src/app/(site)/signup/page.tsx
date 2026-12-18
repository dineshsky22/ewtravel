import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth/current";
import { safeNextPath } from "@/lib/validate";
import { SignUpForm } from "./form";

export const metadata: Metadata = { title: "Create an account | EW Travel" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const next = safeNextPath((await searchParams).next, "");
  if (await getCurrentUser()) redirect(next || "/account");
  return (
    <AuthCard title="Create an account">
      <p className="mb-6 text-slate-600">Save your travellers, see your bookings and pay balances in one place.</p>
      <SignUpForm next={next} />
      <p className="mt-6 text-sm text-slate-600">
        Already have an account? <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="text-sky-800 underline">Log in</Link>
      </p>
    </AuthCard>
  );
}
