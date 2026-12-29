import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GroupView } from "@/components/corporate/group-parts";
import { requireUser } from "@/lib/auth/current";
import { membershipFor } from "@/lib/corporate/accounts";
import { getGroup } from "@/lib/corporate/groups";

export const metadata: Metadata = { title: "Group trip | EW Travel" };

export default async function MemberGroupPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const user = await requireUser(`/account/organisation/groups/${reference}`);
  const [m, g] = await Promise.all([membershipFor(user.id), getGroup(reference)]);
  if (!m || !g || g.organisationId !== m.organisationId) notFound();
  return (
    <main id="main" className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-12">
      <div>
        <Link href="/account/organisation" className="text-sm text-sky-800 underline">Back to {m.name}</Link>
        <h1 className="mt-2 text-2xl font-semibold">{g.name}</h1>
        <p className="mt-1 text-sm text-slate-600">{g.reference}. To change names or rooms, contact EW Travel.</p>
      </div>
      <GroupView g={g} />
    </main>
  );
}
