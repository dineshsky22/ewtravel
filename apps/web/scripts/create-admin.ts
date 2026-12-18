// Creates the first super admin, or gives an existing staff account the super admin role.
//   npm run admin:create -- --email you@example.com --name "Your Name"
// A random password is printed once. Change it after the first login.
import { parseArgs } from "node:util";
import { sql } from "drizzle-orm";
import { hashPassword, newPassword } from "../src/lib/auth/crypto.ts";
import { SUPER_ADMIN_ROLE } from "../src/lib/auth/permissions.ts";
import { openDb, schema } from "./db.ts";

const { values } = parseArgs({ options: { email: { type: "string" }, name: { type: "string" } } });
const email = values.email?.trim().toLowerCase();
const fullName = values.name?.trim();
if (!email || !fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:create -- --email you@example.com --name "Your Name"');
  process.exit(1);
}

const { db, close } = await openDb();
const { users, roles, userRoles, auditLogs } = schema;
try {
  const [role] = await db.select({ id: roles.id }).from(roles).where(sql`${roles.key} = ${SUPER_ADMIN_ROLE}`);
  if (!role) throw new Error("Roles are missing. Run npm run db:seed first.");

  let password: string | null = null;
  let [user] = await db.select({ id: users.id, kind: users.kind }).from(users).where(sql`lower(${users.email}) = ${email}`);
  if (user && user.kind !== "staff") throw new Error("That email belongs to a customer account. Use another email.");
  if (!user) {
    password = newPassword();
    [user] = await db.insert(users)
      .values({ kind: "staff", email, fullName, passwordHash: await hashPassword(password), emailVerifiedAt: new Date() })
      .returning({ id: users.id, kind: users.kind });
  }
  if (!user) throw new Error("Could not create the account.");
  await db.insert(userRoles).values({ userId: user.id, roleId: role.id }).onConflictDoNothing();
  await db.insert(auditLogs).values({ actorId: null, action: "staff.super_admin_created", entityType: "user", entityId: user.id, after: { email, via: "cli" } });

  console.log(`Super admin ready: ${email}`);
  if (password) console.log(`Temporary password (shown once): ${password}`);
} finally {
  await close();
}
