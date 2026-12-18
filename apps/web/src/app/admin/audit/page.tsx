import { desc, eq, lt } from "drizzle-orm";
import Link from "next/link";
import { getDb } from "@/db/client";
import { auditLogs, users } from "@/db/schema";
import { requireStaff } from "@/lib/auth/current";
import { text } from "@/lib/validate";

const PAGE_SIZE = 100;

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("audit.read");
  const before = new Date(text((await searchParams).before));
  const rows = await getDb()
    .select({ id: auditLogs.id, action: auditLogs.action, entityType: auditLogs.entityType, entityId: auditLogs.entityId, ip: auditLogs.ip, createdAt: auditLogs.createdAt, actor: users.fullName })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(Number.isNaN(before.getTime()) ? undefined : lt(auditLogs.createdAt, before))
    .orderBy(desc(auditLogs.createdAt))
    .limit(PAGE_SIZE);
  const last = rows.at(-1);
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Audit log</h1>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr><th className="px-4 py-2">When</th><th className="px-4 py-2">Who</th><th className="px-4 py-2">Action</th><th className="px-4 py-2">On</th><th className="px-4 py-2">IP</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="px-4 py-2 tabular-nums">{r.createdAt.toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur" })}</td>
                <td className="px-4 py-2">{r.actor ?? "—"}</td>
                <td className="px-4 py-2 font-mono text-xs">{r.action}</td>
                <td className="px-4 py-2">
                  {r.entityType === "user" ? <Link href={`/admin/users/${r.entityId}`} className="text-sky-800 underline">user</Link> : `${r.entityType}: ${r.entityId}`}
                </td>
                <td className="px-4 py-2 font-mono text-xs">{r.ip ?? "—"}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">Nothing logged yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
      {rows.length === PAGE_SIZE && last ? (
        <Link href={`/admin/audit?before=${encodeURIComponent(last.createdAt.toISOString())}`} className="text-sm text-sky-800 underline">Older entries</Link>
      ) : null}
    </div>
  );
}
