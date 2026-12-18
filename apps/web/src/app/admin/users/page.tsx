import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import Link from "next/link";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { requireStaff } from "@/lib/auth/current";
import { text } from "@/lib/validate";

const PAGE_SIZE = 50;

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireStaff("users.read");
  const params = await searchParams;
  const kind = params.kind === "staff" ? "staff" : "customer";
  const q = text(params.q).slice(0, 100);
  const page = Math.max(1, Number.parseInt(text(params.page), 10) || 1);

  const filters: SQL[] = [eq(users.kind, kind)];
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    filters.push(or(ilike(users.email, like), ilike(users.fullName, like), ilike(users.phone, like))!);
  }
  const where = and(...filters);
  const db = getDb();
  const [rows, [total]] = await Promise.all([
    db.select({ id: users.id, fullName: users.fullName, email: users.email, phone: users.phone, status: users.status, createdAt: users.createdAt })
      .from(users).where(where).orderBy(desc(users.createdAt)).limit(PAGE_SIZE).offset((page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(users).where(where),
  ]);
  const pages = Math.max(1, Math.ceil((total?.n ?? 0) / PAGE_SIZE));
  const link = (p: number) => `/admin/users?${new URLSearchParams({ kind, ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{kind === "staff" ? "Staff" : "Customers"}</h1>
        {kind === "staff" && actor.permissions.has("staff.manage") ? (
          <Link href="/admin/staff/new" className="rounded-md bg-sky-800 px-3 py-2 text-sm font-medium text-white hover:bg-sky-900">Add staff</Link>
        ) : null}
      </div>
      <form className="flex gap-2">
        <input type="hidden" name="kind" value={kind} />
        <input name="q" defaultValue={q} placeholder="Name, email or phone" aria-label="Search" className="w-72 rounded-md border border-slate-300 bg-white px-3 py-2" />
        <button className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm hover:bg-slate-50">Search</button>
      </form>
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600">
            <tr><th className="px-4 py-2">Name</th><th className="px-4 py-2">Email</th><th className="px-4 py-2">Phone</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Joined</th></tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="px-4 py-2"><Link href={`/admin/users/${u.id}`} className="text-sky-800 underline">{u.fullName}</Link></td>
                <td className="px-4 py-2">{u.email}</td>
                <td className="px-4 py-2">{u.phone ?? "—"}</td>
                <td className="px-4 py-2"><StatusBadge status={u.status} /></td>
                <td className="px-4 py-2 tabular-nums">{u.createdAt.toLocaleDateString("en-MY", { timeZone: "Asia/Kuala_Lumpur" })}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No accounts found.</td></tr> : null}
          </tbody>
        </table>
      </div>
      {pages > 1 ? (
        <div className="flex items-center gap-4 text-sm">
          {page > 1 ? <Link href={link(page - 1)} className="text-sky-800 underline">Previous</Link> : null}
          <span>Page {page} of {pages}</span>
          {page < pages ? <Link href={link(page + 1)} className="text-sky-800 underline">Next</Link> : null}
        </div>
      ) : null}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const style = status === "active" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800";
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${style}`}>{status}</span>;
}
