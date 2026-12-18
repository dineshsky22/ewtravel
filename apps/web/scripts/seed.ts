// Writes the roles and permissions from src/lib/auth/permissions.ts into the database.
// Safe to run again: it adds new roles, updates names and replaces each role's permissions.
// Roles removed from the code are left in place, so nobody loses access by surprise; delete them by hand.
import { eq, notInArray } from "drizzle-orm";
import { ROLES } from "../src/lib/auth/permissions.ts";
import { openDb, schema } from "./db.ts";

const { db, close } = await openDb();
const { roles, rolePermissions } = schema;
try {
  await db.transaction(async (tx) => {
    for (const def of ROLES) {
      const [role] = await tx
        .insert(roles)
        .values({ key: def.key, name: def.name, description: def.description })
        .onConflictDoUpdate({ target: roles.key, set: { name: def.name, description: def.description } })
        .returning({ id: roles.id });
      if (!role) throw new Error(`Could not save role ${def.key}`);
      await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, role.id));
      await tx.insert(rolePermissions).values(def.permissions.map((permission) => ({ roleId: role.id, permission })));
    }
  });
  const extra = await db.select({ key: roles.key }).from(roles).where(notInArray(roles.key, ROLES.map((r) => r.key)));
  console.log(`Roles synced: ${ROLES.map((r) => r.key).join(", ")}`);
  if (extra.length) console.log(`Not in code, left as is: ${extra.map((r) => r.key).join(", ")}`);
} finally {
  await close();
}
