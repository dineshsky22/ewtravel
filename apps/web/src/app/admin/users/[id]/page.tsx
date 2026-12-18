import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { auditLogs, sessions, userRoles, users } from "@/db/schema";
import { FormMessage } from "@/components/form";
import { listRoles, manageableRoleIds } from "@/lib/auth/admin";
import { requireStaff } from "@/lib/auth/current";
import { RolesForm, StatusForm } from "./forms";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const when = (d: Date) => d.toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur" });

export default async function UserPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireStaff("users.read");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, id));
  if (!user) notFound();

  const [activeSessions, history, assigned, roles] = await Promise.all([
    db.select({ platform: sessions.platform, lastSeenAt: sessions.lastSeenAt, expiresAt: sessions.expiresAt })
      .from(sessions).where(eq(sessions.userId, id)).orderBy(desc(sessions.lastSeenAt)).limit(10),
    actor.permissions.has("audit.read")
      ? db.select({ action: auditLogs.action, createdAt: auditLogs.createdAt }).from(auditLogs)
        .where(eq(auditLogs.entityId, id)).orderBy(desc(auditLogs.createdAt)).limit(20)
      : Promise.resolve([]),
    db.select({ roleId: userRoles.roleId }).from(userRoles).where(eq(userRoles.userId, id)),
    user.kind === "staff" ? listRoles() : Promise.resolve([]),
  ]);
  const manageable = user.kind === "staff" && actor.permissions.has("roles.assign") && actor.id !== id
    ? await manageableRoleIds(actor) : new Set<string>();
  const statusPermission = user.kind === "staff" ? "staff.manage" : "users.manage";
  const canChangeStatus = actor.permissions.has(statusPermission) && actor.id !== id && user.status !== "deleted";
  const invited = (await searchParams).invited;

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <div>
        <Link href={`/admin/users?kind=${user.kind}`} className="text-sm text-sky-800 underline">Back to {user.kind === "staff" ? "staff" : "customers"}</Link>
        <h1 className="mt-2 text-2xl font-semibold">{user.fullName}</h1>
        <p className="text-slate-600">{user.kind === "staff" ? "Staff" : "Customer"} · {user.status}</p>
      </div>
      {invited ? <FormMessage success={`Staff account added. We emailed ${user.email} a link to set a password. It works for 3 days.`} /> : null}

      <dl className="grid grid-cols-[10rem_1fr] gap-x-4 gap-y-2 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        <dt className="text-slate-500">Email</dt><dd>{user.email} {user.emailVerifiedAt ? "(confirmed)" : "(not confirmed)"}</dd>
        <dt className="text-slate-500">Phone</dt><dd>{user.phone ?? "—"}</dd>
        <dt className="text-slate-500">Language</dt><dd>{user.locale === "ms" ? "Bahasa Melayu" : "English"}</dd>
        <dt className="text-slate-500">Joined</dt><dd>{when(user.createdAt)}</dd>
        <dt className="text-slate-500">Password set</dt><dd>{user.passwordHash ? "Yes" : "No, invite not used yet"}</dd>
      </dl>

      {canChangeStatus ? <StatusForm userId={id} status={user.status} /> : null}

      {user.kind === "staff" ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Roles</h2>
          <RolesForm
            userId={id}
            roles={roles.map((r) => ({ id: r.id, name: r.name, description: r.description ?? "", editable: manageable.has(r.id) }))}
            assigned={assigned.map((a) => a.roleId)}
            canEdit={manageable.size > 0}
          />
          {actor.id === id ? <p className="text-sm text-slate-500">You cannot change your own roles.</p> : null}
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Signed in on</h2>
        {activeSessions.length ? (
          <ul className="text-sm">
            {activeSessions.map((s, i) => (
              <li key={i}>{s.platform}, last seen {s.lastSeenAt ? when(s.lastSeenAt) : "—"}{s.expiresAt < new Date() ? " (expired)" : ""}</li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-500">No sessions.</p>}
      </section>

      {actor.permissions.has("audit.read") ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Recent activity</h2>
          <ul className="text-sm">
            {history.map((h, i) => <li key={i}><span className="tabular-nums text-slate-500">{when(h.createdAt)}</span> {h.action}</li>)}
            {history.length === 0 ? <li className="text-slate-500">Nothing yet.</li> : null}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
