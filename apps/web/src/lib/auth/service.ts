// Accounts, sessions and one-time email links. Shared by the website (server actions) and the API (/api/v1/auth).
// Nothing here reads cookies or headers: callers pass the request details in.
import "server-only";
import { and, count, eq, gt, inArray, isNull, max, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { auditLogs, authTokens, rolePermissions, roles, sessions, userRoles, users } from "@/db/schema";
import { audit } from "@/lib/audit";
import { linkBookingsByEmail } from "@/lib/bookings/service";
import { sendMail, siteUrl } from "@/lib/mailer";
import type { RequestInfo } from "@/lib/request-info";
import { burnPasswordCheck, hashPassword, hashToken, newToken, verifyPassword } from "./crypto";
import { isPermission, type Permission } from "./permissions";

export type Platform = "web" | "ios" | "android";

export type AuthUser = {
  id: string;
  kind: "customer" | "staff";
  email: string;
  fullName: string;
  phone: string | null;
  locale: string;
  emailVerifiedAt: Date | null;
  roles: string[];
  permissions: Set<Permission>;
};

const DAY = 24 * 60 * 60 * 1000;
const SESSION_LIFETIME = { customer: 30 * DAY, staff: 12 * 60 * 60 * 1000 } as const;
const TOKEN_LIFETIME = { password_reset: 60 * 60 * 1000, email_verify: 7 * DAY } as const;
/** A staff invite is a password reset link that lasts longer. */
const STAFF_INVITE_LIFETIME = 3 * DAY;
const LOGIN_LOCK = { attempts: 5, windowMs: 15 * 60 * 1000 } as const;
const LAST_SEEN_EVERY_MS = 5 * 60 * 1000;

const userColumns = {
  id: users.id,
  kind: users.kind,
  email: users.email,
  fullName: users.fullName,
  phone: users.phone,
  locale: users.locale,
  status: users.status,
  emailVerifiedAt: users.emailVerifiedAt,
};

async function loadAccess(userId: string) {
  const rows = await getDb()
    .select({ role: roles.key, permission: rolePermissions.permission })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .where(eq(userRoles.userId, userId));
  const roleKeys = [...new Set(rows.map((r) => r.role))].sort();
  const permissions = new Set<Permission>();
  for (const r of rows) if (r.permission && isPermission(r.permission)) permissions.add(r.permission);
  return { roles: roleKeys, permissions };
}

function emailMatches(email: string) {
  return sql`lower(${users.email}) = ${email.toLowerCase()}`;
}

// ---------- Sign up ----------

export type RegisterInput = { fullName: string; email: string; password: string; phone: string | null; locale: "en" | "ms" };

export async function registerCustomer(input: RegisterInput, info: RequestInfo) {
  const db = getDb();
  const passwordHash = await hashPassword(input.password);
  const [user] = await db
    .insert(users)
    .values({ kind: "customer", email: input.email, passwordHash, fullName: input.fullName, phone: input.phone, locale: input.locale })
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (!user) return { ok: false as const, error: "email_taken" as const };
  await audit({ actorId: user.id, action: "auth.registered", entityType: "user", entityId: user.id, ip: info.ip });
  await sendEmailVerification(user.id, input.email);
  return { ok: true as const, userId: user.id };
}

// ---------- Log in ----------

export type LoginResult =
  | { ok: true; userId: string; kind: "customer" | "staff" }
  | { ok: false; error: "invalid" | "locked" };

export async function authenticate(emailInput: string, password: string, info: RequestInfo): Promise<LoginResult> {
  const db = getDb();
  const email = emailInput.toLowerCase();
  const [user] = await db
    .select({ id: users.id, kind: users.kind, status: users.status, passwordHash: users.passwordHash })
    .from(users)
    .where(emailMatches(email));

  // Failures count for 15 minutes, but a successful login or password reset starts the count again.
  let since = new Date(Date.now() - LOGIN_LOCK.windowMs);
  if (user) {
    const [last] = await db
      .select({ at: max(auditLogs.createdAt) })
      .from(auditLogs)
      .where(and(
        eq(auditLogs.entityType, "user"),
        eq(auditLogs.entityId, user.id),
        inArray(auditLogs.action, ["auth.login", "auth.password_reset"]),
      ));
    if (last?.at && last.at > since) since = last.at;
  }
  const [failures] = await db
    .select({ n: count() })
    .from(auditLogs)
    .where(and(
      eq(auditLogs.action, "auth.login_failed"),
      eq(auditLogs.entityType, "login_email"),
      eq(auditLogs.entityId, email),
      gt(auditLogs.createdAt, since),
    ));
  if ((failures?.n ?? 0) >= LOGIN_LOCK.attempts) return { ok: false, error: "locked" };

  const valid = user?.passwordHash
    ? await verifyPassword(password, user.passwordHash)
    : (await burnPasswordCheck(password), false);

  // A suspended account gets the same answer as a wrong password, so the status is not revealed.
  if (!user || !valid || user.status !== "active") {
    await audit({ actorId: user?.id ?? null, action: "auth.login_failed", entityType: "login_email", entityId: email, ip: info.ip });
    return { ok: false, error: "invalid" };
  }
  return { ok: true, userId: user.id, kind: user.kind };
}

// ---------- Sessions ----------

export async function createSession(userId: string, kind: "customer" | "staff", platform: Platform, info: RequestInfo) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME[kind]);
  await getDb().insert(sessions).values({
    userId, tokenHash: hashToken(token), platform, expiresAt, ip: info.ip, userAgent: info.userAgent, lastSeenAt: new Date(),
  });
  await audit({ actorId: userId, action: "auth.login", entityType: "user", entityId: userId, after: { platform }, ip: info.ip });
  return { token, expiresAt };
}

/** The signed-in user for a session token, or null if the token is unknown, expired or the account is not active. */
export async function userForSessionToken(token: string): Promise<AuthUser | null> {
  if (!token || token.length > 100) return null;
  const db = getDb();
  const [row] = await db
    .select({ ...userColumns, sessionId: sessions.id, expiresAt: sessions.expiresAt, lastSeenAt: sessions.lastSeenAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.tokenHash, hashToken(token)));
  if (!row || row.expiresAt <= new Date() || row.status !== "active") return null;

  if (!row.lastSeenAt || Date.now() - row.lastSeenAt.getTime() > LAST_SEEN_EVERY_MS) {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, row.sessionId));
  }
  // Customers never get staff permissions, even if a role was attached by mistake.
  const access = row.kind === "staff" ? await loadAccess(row.id) : { roles: [], permissions: new Set<Permission>() };
  return {
    id: row.id, kind: row.kind, email: row.email, fullName: row.fullName, phone: row.phone, locale: row.locale,
    emailVerifiedAt: row.emailVerifiedAt, ...access,
  };
}

export async function revokeSession(token: string) {
  const [row] = await getDb().delete(sessions).where(eq(sessions.tokenHash, hashToken(token))).returning({ userId: sessions.userId });
  if (row) await audit({ actorId: row.userId, action: "auth.logout", entityType: "user", entityId: row.userId });
}

export async function revokeAllSessions(userId: string, exceptToken?: string) {
  const db = getDb();
  if (exceptToken) {
    await db.delete(sessions).where(and(eq(sessions.userId, userId), sql`${sessions.tokenHash} <> ${hashToken(exceptToken)}`));
  } else {
    await db.delete(sessions).where(eq(sessions.userId, userId));
  }
}

// ---------- One-time email links ----------

async function issueToken(userId: string, purpose: "password_reset" | "email_verify", lifetimeMs = TOKEN_LIFETIME[purpose]) {
  const db = getDb();
  // Only the newest link of each kind works.
  await db.delete(authTokens).where(and(eq(authTokens.userId, userId), eq(authTokens.purpose, purpose), isNull(authTokens.usedAt)));
  const token = newToken();
  await db.insert(authTokens).values({ userId, purpose, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + lifetimeMs) });
  return token;
}

/** Marks the link used and returns its user. Null if it is unknown, used or expired. */
async function consumeToken(token: string, purpose: "password_reset" | "email_verify") {
  if (!token || token.length > 100) return null;
  const [row] = await getDb()
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(and(
      eq(authTokens.tokenHash, hashToken(token)),
      eq(authTokens.purpose, purpose),
      isNull(authTokens.usedAt),
      gt(authTokens.expiresAt, new Date()),
    ))
    .returning({ userId: authTokens.userId });
  return row?.userId ?? null;
}

export async function sendEmailVerification(userId: string, email: string) {
  const token = await issueToken(userId, "email_verify");
  await sendMail({
    to: email,
    subject: "Confirm your EW Travel email",
    text: `Confirm your email address by opening this link:\n${siteUrl()}/verify-email?token=${token}\n\nThe link works for 7 days.`,
  });
}

export async function verifyEmail(token: string) {
  const userId = await consumeToken(token, "email_verify");
  if (!userId) return false;
  await getDb().update(users).set({ emailVerifiedAt: new Date() }).where(and(eq(users.id, userId), isNull(users.emailVerifiedAt)));
  await linkBookingsByEmail(userId);
  await audit({ actorId: userId, action: "auth.email_verified", entityType: "user", entityId: userId });
  return true;
}

/** Always behaves the same, so nobody can use it to find out which emails have accounts. */
export async function requestPasswordReset(emailInput: string, info: RequestInfo) {
  const [user] = await getDb()
    .select({ id: users.id, email: users.email, status: users.status })
    .from(users)
    .where(emailMatches(emailInput));
  if (!user || user.status !== "active") return;
  const token = await issueToken(user.id, "password_reset");
  await audit({ actorId: user.id, action: "auth.password_reset_requested", entityType: "user", entityId: user.id, ip: info.ip });
  await sendMail({
    to: user.email,
    subject: "Reset your EW Travel password",
    text: `Set a new password by opening this link:\n${siteUrl()}/reset-password?token=${token}\n\nThe link works for 1 hour. If you did not ask for this, ignore this email.`,
  });
}

/** Sets the new password and signs the account out everywhere. */
export async function resetPassword(token: string, password: string, info: RequestInfo) {
  const userId = await consumeToken(token, "password_reset");
  if (!userId) return false;
  const passwordHash = await hashPassword(password);
  // Opening the emailed link also proves the email address.
  await getDb().update(users)
    .set({ passwordHash, emailVerifiedAt: sql`coalesce(${users.emailVerifiedAt}, now())` })
    .where(eq(users.id, userId));
  await linkBookingsByEmail(userId);
  await revokeAllSessions(userId);
  await audit({ actorId: userId, action: "auth.password_reset", entityType: "user", entityId: userId, ip: info.ip });
  return true;
}

export async function changePassword(userId: string, current: string, next: string, keepToken: string, info: RequestInfo) {
  const db = getDb();
  const [user] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, userId));
  if (!user?.passwordHash || !(await verifyPassword(current, user.passwordHash))) return false;
  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, userId));
  await revokeAllSessions(userId, keepToken);
  await audit({ actorId: userId, action: "auth.password_changed", entityType: "user", entityId: userId, ip: info.ip });
  return true;
}

// ---------- Staff ----------

/** Adds a staff account with no password and emails a link to set one. */
export async function inviteStaff(
  input: { fullName: string; email: string; roleIds: string[] },
  actorId: string,
  info: RequestInfo,
) {
  const db = getDb();
  const [user] = await db
    .insert(users)
    .values({ kind: "staff", email: input.email, fullName: input.fullName })
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (!user) return { ok: false as const, error: "email_taken" as const };
  if (input.roleIds.length) {
    await db.insert(userRoles).values(input.roleIds.map((roleId) => ({ userId: user.id, roleId })));
  }
  const token = await issueToken(user.id, "password_reset", STAFF_INVITE_LIFETIME);
  await audit({
    actorId, action: "staff.invited", entityType: "user", entityId: user.id,
    after: { email: input.email, fullName: input.fullName, roleIds: input.roleIds }, ip: info.ip,
  });
  await sendMail({
    to: input.email,
    subject: "Your EW Travel staff account",
    text: `An EW Travel staff account was created for you.\nSet your password here:\n${siteUrl()}/reset-password?token=${token}\n\nThe link works for 3 days.`,
  });
  return { ok: true as const, userId: user.id };
}

/** A customer account made by staff for an organisation member. The person sets a password from the email (3 days). */
export async function inviteCustomer(input: { fullName: string; email: string }, subject: string, actorId: string, info: RequestInfo) {
  const [user] = await getDb()
    .insert(users)
    .values({ kind: "customer", email: input.email, fullName: input.fullName })
    .onConflictDoNothing()
    .returning({ id: users.id });
  if (!user) return { ok: false as const };
  const token = await issueToken(user.id, "password_reset", STAFF_INVITE_LIFETIME);
  await audit({ actorId, action: "customer.invited", entityType: "user", entityId: user.id, after: { email: input.email, fullName: input.fullName }, ip: info.ip });
  await sendMail({
    to: input.email,
    subject,
    text: `Hello ${input.fullName},\n\nEW Travel made an account for you.\nSet your password here:\n${siteUrl()}/reset-password?token=${token}\n\nThe link works for 3 days.`,
  });
  return { ok: true as const, userId: user.id };
}

export async function roleIdsByKey(keys: string[]) {
  if (!keys.length) return [];
  return getDb().select({ id: roles.id, key: roles.key }).from(roles).where(inArray(roles.key, keys));
}
