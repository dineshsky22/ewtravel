import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/current";
import { todayMY } from "@/lib/search";
import { getSosCountry, SOS_SERVICES } from "@/lib/sos";
import { NumberForm } from "../../forms";

export default async function SosNumberPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ id?: string }> }) {
  await requireStaff("sos.manage");
  const [{ code }, { id }] = await Promise.all([params, searchParams]);
  const c = await getSosCountry(code.toUpperCase());
  if (!c) notFound();
  const row = id ? c.contacts.find((n) => n.id === id) : undefined;
  if (id && !row) notFound();
  const initial = row ? { ...row, sortOrder: String(row.sortOrder), isPublished: String(row.isPublished) } : {};
  return (
    <div className="flex flex-col gap-6">
      <Link href={`/admin/sos/${c.code}`} className="text-sm text-sky-800 underline">{c.name}</Link>
      <h1 className="text-2xl font-semibold">{row ? "Change number" : "Add number"}, {c.name}</h1>
      <NumberForm code={c.code} id={row?.id ?? ""} initial={initial} today={todayMY()} services={SOS_SERVICES} />
    </div>
  );
}
