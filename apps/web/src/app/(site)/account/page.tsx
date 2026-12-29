import type { Metadata } from "next";
import Link from "next/link";
import { logOut } from "@/app/actions/auth";
import { FormMessage } from "@/components/form";
import { requireUser } from "@/lib/auth/current";
import { membershipFor } from "@/lib/corporate/accounts";
import { PasswordForm, ProfileForm, ResendVerification } from "./forms";

export const metadata: Metadata = { title: "My account | EW Travel" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser("/account");
  const welcome = (await searchParams).welcome;
  const member = user.kind === "customer" ? await membershipFor(user.id) : null;
  return (
    <main id="main" className="mx-auto flex w-full max-w-2xl flex-col gap-10 px-6 py-12">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">My account</h1>
          <p className="text-slate-600">{user.email}</p>
        </div>
        <form action={logOut}>
          <button type="submit" className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">Log out</button>
        </form>
      </div>

      {welcome ? <FormMessage success="Welcome to EW Travel. Your account is ready." /> : null}

      {user.emailVerifiedAt ? null : (
        <section className="rounded-md border border-amber-300 bg-amber-50 p-4">
          <p className="text-amber-900">Please confirm your email. We sent a link to {user.email}.</p>
          <ResendVerification />
        </section>
      )}

      {member ? (
        <section className="flex flex-col gap-2 rounded-xl border border-sky-200 bg-sky-50/50 p-4">
          <h2 className="text-lg font-semibold">{member.name}</h2>
          <p className="text-sm text-slate-600">Travel requests, approvals and quotations for your organisation.</p>
          <Link href="/account/organisation" className="self-start text-sky-800 underline">Open my organisation</Link>
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">My bookings</h2>
        <Link href="/account/bookings" className="self-start text-sky-800 underline">See my bookings</Link>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Profile</h2>
        <ProfileForm fullName={user.fullName} phone={user.phone ?? ""} locale={user.locale} />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Change password</h2>
        <PasswordForm />
      </section>
    </main>
  );
}
