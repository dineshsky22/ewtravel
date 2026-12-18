import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/site-header";
import { FormMessage } from "@/components/form";
import { getCurrentUser } from "@/lib/auth/current";
import { safeNextPath } from "@/lib/validate";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Log in | EW Travel" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = safeNextPath(params.next, "");
  const user = await getCurrentUser();
  if (user) redirect(next || (user.kind === "staff" ? "/admin" : "/account"));
  return (
    <AuthCard title="Log in">
      {params.reset ? <div className="mb-4"><FormMessage success="Your password is changed. Log in with the new one." /></div> : null}
      <LoginForm next={next} />
      <p className="mt-6 text-sm text-slate-600">
        New to EW Travel? <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="text-sky-800 underline">Create an account</Link>
      </p>
    </AuthCard>
  );
}
