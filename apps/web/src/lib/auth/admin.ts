// Staff admin actions on accounts and roles. Every function checks permissions itself.
import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { rolePermissions, roles, userRoles, users } from "@/db/schema";
import { audit } from "@/lib/audit";
import type { RequestInfo } from "@/lib/request-info";
import { isPermission, SUPER_ADMIN_ROLE } from "./permissions";
import { revokeAllSessions, type AuthUser } from "./service";

export type AdminResult = { ok: true } | { ok: false; error: string };

export async function listRoles() {
  const db = getDb();
  const rows = await db.select().from(roles).orderBy(roles.name);
  const perms = await db.select().from(rolePermissions);
  return rows.map((r) => ({ ...r, permissions: perms.filter((p) => p.roleId === r.id).map((p) => p.permission).sort() }));
}

/**
 * A role can be given or removed only by someone who holds every permission in it.
 * The super admin role can be given or removed only by a super admin.
 */
function canManageRole(actor: AuthUser, role: { key: string; permissions: string[] }) {
  if (!actor.permissions.has("roles.assign")) return false;
  if (role.key === SUPER_ADMIN_ROLE) return actor.roles.includes(SUPER_ADMIN_ROLE);
  return role.permissions.every((p) => isPermission(p) && actor.permissions.has(p));
}

export async function manageableRoleIds(actor: AuthUser) {
  return new Set((await listRoles()).filter((r) => canManageRole(actor, r)).map((r) => r.id));
}

export async function setUserRoles(actor: AuthUser, userId: string, wantedRoleIds: string[], info: RequestInfo): Promise<AdminResult> {
  if (!actor.permissions.has("roles.assign")) return { ok: false, error: "You cannot change roles." };
  if (actor.id === userId) return { ok: false, error: "You cannot change your own roles. Ask another admin." };
  const db = getDb();
  const [target] = await db.select({ kind: users.kind }).from(users).where(eq(users.id, userId));
  if (!target) return { ok: false, error: "Account not found." };
  if (target.kind !== "staff") return { ok: false, error: "Only staff accounts have roles." };

  const all = await listRoles();
  const wanted = new Set(wantedRoleIds.filter((id) => all.some((r) => r.id === id)));
  const current = new Set((await db.select({ roleId: userRoles.roleId }).from(userRoles).where(eq(userRoles.userId, userId))).map((r) => r.roleId));
  const added = [...wanted].filter((id) => !current.has(id));
  const removed = [...current].filter((id) => !wanted.has(id));
  for (const id of [...added, ...removed]) {
    const role = all.find((r) => r.id === id);
    if (!role || !canManageRole(actor, role)) return { ok: false, error: `You cannot give or remove the ${role?.name ?? "selected"} role.` };
  }
  if (!added.length && !removed.length) return { ok: true };

  await db.transaction(async (tx) => {
    if (removed.length) await tx.delete(userRoles).where(and(eq(userRoles.userId, userId), inArray(userRoles.roleId, removed)));
    if (added.length) await tx.insert(userRoles).values(added.map((roleId) => ({ userId, roleId })));
  });
  const keys = (ids: Iterable<string>) => [...ids].map((id) => all.find((r) => r.id === id)?.key).sort();
  await audit({ actorId: actor.id, action: "staff.roles_changed", entityType: "user", entityId: userId, before: keys(current), after: keys(wanted), ip: info.ip });
  return { ok: true };
}

/** Suspending signs the account out everywhere. Customers need users.manage; staff need staff.manage. */
export async function setUserStatus(actor: AuthUser, userId: string, status: "active" | "suspended", info: RequestInfo): Promise<AdminResult> {
  if (actor.id === userId) return { ok: false, error: "You cannot change your own status." };
  const db = getDb();
  const [target] = await db.select({ kind: users.kind, status: users.status }).from(users).where(eq(users.id, userId));
  if (!target || target.status === "deleted") return { ok: false, error: "Account not found." };
  const needed = target.kind === "staff" ? "staff.manage" : "users.manage";
  if (!actor.permissions.has(needed)) return { ok: false, error: "You cannot change this account's status." };
  if (target.kind === "staff") {
    const targetRoles = await db.select({ key: roles.key }).from(userRoles).innerJoin(roles, eq(roles.id, userRoles.roleId)).where(eq(userRoles.userId, userId));
    if (targetRoles.some((r) => r.key === SUPER_ADMIN_ROLE) && !actor.roles.includes(SUPER_ADMIN_ROLE)) {
      return { ok: false, error: "Only a super admin can change a super admin's status." };
    }
  }
  if (target.status === status) return { ok: true };
  await db.update(users).set({ status }).where(eq(users.id, userId));
  if (status === "suspended") await revokeAllSessions(userId);
  await audit({ actorId: actor.id, action: `user.${status === "suspended" ? "suspended" : "reactivated"}`, entityType: "user", entityId: userId, before: { status: target.status }, after: { status }, ip: info.ip });
  return { ok: true };
}
