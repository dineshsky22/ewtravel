import "server-only";
import { getDb } from "@/db/client";
import { auditLogs } from "@/db/schema";

export type AuditEntry = {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
};

/** Writes one audit row. Never put passwords, tokens or passport numbers in before/after. */
export async function audit(entry: AuditEntry): Promise<void> {
  await getDb().insert(auditLogs).values({
    actorId: entry.actorId,
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    before: entry.before ?? null,
    after: entry.after ?? null,
    ip: entry.ip ?? null,
  });
}
