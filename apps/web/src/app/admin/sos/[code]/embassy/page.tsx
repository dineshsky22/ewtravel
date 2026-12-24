import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/current";
import { todayMY } from "@/lib/search";
import { getSosCountry } from "@/lib/sos";
import { EmbassyForm } from "../../forms";

export default async function SosEmbassyPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ id?: string }> }) {
  await requireStaff("sos.manage");
  const [{ code }, { id }] = await Promise.all([params, searchParams]);
  const c = await getSosCountry(code.toUpperCase());
  if (!c) notFound();
  const row = id ? c.embassies.find((e) => e.id === id) : undefined;
  if (id && !row) notFound();
  const initial = row ? { ...row, isPublished: String(row.isPublished) } : {};
  return (
    <div className="flex flex-col gap-6">
      <Link href={`/admin/sos/${c.code}`} className="text-sm text-sky-800 underline">{c.name}</Link>
      <h1 className="text-2xl font-semibold">{row ? "Change embassy" : "Add embassy"}, {c.name}</h1>
      <EmbassyForm code={c.code} id={row?.id ?? ""} initial={initial} today={todayMY()} />
    </div>
  );
}
