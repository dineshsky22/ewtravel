// Promotion codes: checked at checkout, and claimed in the same transaction as the booking,
// so a code with a use limit cannot be used more times than allowed even when two people book at once.
import "server-only";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { promotions } from "@/db/schema";
import { audit } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth/service";
import { formatMoney } from "@/lib/money";

export type Promotion = typeof promotions.$inferSelect;
type ProductType = NonNullable<Promotion["productType"]>;
type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");

export function discountFor(p: Pick<Promotion, "kind" | "value">, subtotal: number): number {
  const off = p.kind === "percent" ? Math.round((subtotal * p.value) / 100) : p.value;
  return Math.max(0, Math.min(off, subtotal));
}

export function describePromotion(p: Pick<Promotion, "kind" | "value">): string {
  return p.kind === "percent" ? `${p.value}% off` : `${formatMoney(p.value)} off`;
}

export type PromotionCheck = { ok: true; promotion: Promotion; discount: number } | { ok: false; error: string };

/** Whether a code can be used now. The same wording for an unknown and an expired code, so codes cannot be guessed. */
export async function checkPromotion(code: string, type: ProductType, subtotal: number, today: string): Promise<PromotionCheck> {
  const clean = normalizeCode(code);
  if (!clean) return { ok: false, error: "Enter a promotion code." };
  const [p] = await getDb().select().from(promotions).where(eq(promotions.code, clean));
  const unusable = { ok: false as const, error: "This code is not valid or has expired." };
  if (!p || !p.isActive || today < p.startsOn || today > p.endsOn) return unusable;
  if (p.maxUses !== null && p.usedCount >= p.maxUses) return unusable;
  if (p.productType && p.productType !== type) return { ok: false, error: "This code is for a different kind of booking." };
  if (p.minSpend && subtotal < p.minSpend) return { ok: false, error: `This code needs a total of at least ${formatMoney(p.minSpend)}.` };
  return { ok: true, promotion: p, discount: discountFor(p, subtotal) };
}

/** Counts one use, inside the booking's transaction. False when the code ran out in the meantime. */
export async function claimPromotion(tx: Tx, id: string, today: string): Promise<boolean> {
  const rows = await tx.update(promotions).set({ usedCount: sql`${promotions.usedCount} + 1` })
    .where(and(
      eq(promotions.id, id), eq(promotions.isActive, true), lte(promotions.startsOn, today), gte(promotions.endsOn, today),
      sql`(${promotions.maxUses} is null or ${promotions.usedCount} < ${promotions.maxUses})`,
    )).returning({ id: promotions.id });
  return rows.length === 1;
}

// ---------- Staff ----------

export async function listPromotions() {
  return getDb().select().from(promotions).orderBy(desc(promotions.createdAt)).limit(500);
}

export type PromotionInput = Pick<Promotion, "code" | "description" | "kind" | "value" | "productType" | "minSpend" | "startsOn" | "endsOn" | "maxUses">;

export async function createPromotion(input: PromotionInput, actor: AuthUser, ip: string | null): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!actor.permissions.has("promotions.manage")) return { ok: false, error: "You cannot manage promotions." };
  const [row] = await getDb().insert(promotions).values({ ...input, code: normalizeCode(input.code), createdById: actor.id })
    .onConflictDoNothing().returning({ id: promotions.id });
  if (!row) return { ok: false, error: "That code already exists. Choose another." };
  await audit({ actorId: actor.id, action: "promotion.created", entityType: "promotion", entityId: row.id, after: { ...input }, ip });
  return { ok: true };
}

export async function setPromotionActive(id: string, active: boolean, actor: AuthUser, ip: string | null) {
  if (!actor.permissions.has("promotions.manage")) return { ok: false as const, error: "You cannot manage promotions." };
  const [row] = await getDb().update(promotions).set({ isActive: active }).where(eq(promotions.id, id)).returning({ id: promotions.id });
  if (!row) return { ok: false as const, error: "Promotion not found." };
  await audit({ actorId: actor.id, action: active ? "promotion.resumed" : "promotion.stopped", entityType: "promotion", entityId: id, ip });
  return { ok: true as const };
}
