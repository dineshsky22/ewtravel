// RFQ and tender records: deadline, documents, the staff member preparing it, and the result.
import "server-only";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb } from "@/db/client";
import { files, organisations, tenders, users } from "@/db/schema";
import { audit } from "@/lib/audit";
import { newTenderReference } from "@/lib/bookings/reference";
import { parseMoney } from "@/lib/money";
import { discardStored, readDocuments, storeDocuments } from "@/lib/storage";
import { isUuid, text, type FieldErrors } from "@/lib/validate";
import type { Result } from "./accounts";
import { TENDER_KINDS, TENDER_STATUSES, isOneOf, type TenderKind, type TenderStatus } from "./labels";

export const TENDER_DOCUMENT = "tender_document";

export type TenderInput = {
  kind: TenderKind; title: string; issuer: string; issuerReference: string | null; organisationId: string | null;
  closesAt: Date; estimatedValue: number | null; assignedToId: string | null; notes: string | null;
};

/** `closesAt` is typed as Malaysia time, for example 2027-01-15 and 12:00. */
export function readTenderForm(form: FormData) {
  const errors: FieldErrors = {};
  const kind = text(form.get("kind"));
  if (!isOneOf(TENDER_KINDS, kind)) errors.kind = "Choose RFQ or tender.";
  const title = text(form.get("title")).replace(/\s+/g, " ");
  if (title.length < 3 || title.length > 200) errors.title = "Enter the title, up to 200 characters.";
  const issuer = text(form.get("issuer")).replace(/\s+/g, " ");
  if (issuer.length < 2 || issuer.length > 200) errors.issuer = "Enter who issued it.";
  const issuerReference = text(form.get("issuerReference")).slice(0, 80) || null;
  const organisationText = text(form.get("organisationId"));
  const organisationId = isUuid(organisationText) ? organisationText : null;
  const closesOn = text(form.get("closesOn"));
  const closesTime = text(form.get("closesTime")) || "12:00";
  const closesAt = new Date(`${closesOn}T${closesTime}:00+08:00`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(closesOn) || !/^\d{2}:\d{2}$/.test(closesTime) || Number.isNaN(closesAt.getTime())) errors.closesOn = "Choose the closing date and time.";
  const valueText = text(form.get("estimatedValue"));
  const estimatedValue = valueText ? parseMoney(valueText) : null;
  if (valueText && estimatedValue === null) errors.estimatedValue = "Enter an amount, for example 250000.00.";
  const assignedText = text(form.get("assignedToId"));
  const assignedToId = isUuid(assignedText) ? assignedText : null;
  const notes = text(form.get("notes")).slice(0, 4000) || null;
  const values = { kind, title, issuer, issuerReference: issuerReference ?? "", organisationId: organisationText, closesOn, closesTime, estimatedValue: valueText, assignedToId: assignedText, notes: notes ?? "" };
  return { errors, values, input: { kind: kind as TenderKind, title, issuer, issuerReference, organisationId, closesAt, estimatedValue, assignedToId, notes } satisfies TenderInput };
}

/** Active staff who can work on corporate business, for the "Assigned to" list. */
export async function staffChoices() {
  const rows = await getDb().select({ id: users.id, fullName: users.fullName }).from(users)
    .where(and(eq(users.kind, "staff"), eq(users.status, "active"))).orderBy(asc(users.fullName));
  return rows.map((r) => [r.id, r.fullName] as const);
}

export async function createTender(input: TenderInput, fileValues: FormDataEntryValue[], actorId: string, ip: string | null) {
  const docs = await readDocuments(fileValues);
  if (!docs.ok) return { ok: false as const, error: docs.error.replace(/\{(\w+)\}/g, (_, k) => String(docs.values?.[k] ?? "")) };
  const staged = await storeDocuments(docs.documents);
  const db = getDb();
  try {
    for (let i = 0; i < 5; i++) {
      const saved = await db.transaction(async (tx) => {
        const [row] = await tx.insert(tenders).values({ ...input, reference: newTenderReference(), createdById: actorId })
          .onConflictDoNothing().returning({ id: tenders.id, reference: tenders.reference });
        if (!row) return undefined;
        if (staged.length) await tx.insert(files).values(staged.map((f) => ({ ...f, entityType: TENDER_DOCUMENT, entityId: row.id, uploadedById: actorId })));
        return row;
      });
      if (saved) {
        await audit({ actorId, action: "tender.create", entityType: "tender", entityId: saved.id, after: { ...input, reference: saved.reference, files: staged.length }, ip });
        return { ok: true as const, reference: saved.reference };
      }
    }
    throw new Error("Could not create a unique reference.");
  } catch (error) {
    await discardStored(staged);
    throw error;
  }
}

export async function updateTender(reference: string, input: TenderInput, actorId: string, ip: string | null): Promise<Result> {
  const db = getDb();
  const [before] = await db.select().from(tenders).where(eq(tenders.reference, reference));
  if (!before) return { ok: false, error: "This record no longer exists." };
  await db.update(tenders).set(input).where(eq(tenders.id, before.id));
  await audit({ actorId, action: "tender.update", entityType: "tender", entityId: before.id, before, after: input, ip });
  return { ok: true };
}

/** Submitted records the time it went in; won, lost and withdrawn record the result and when it was known. */
export async function setTenderStatus(reference: string, status: TenderStatus, result: string | null, actorId: string, ip: string | null): Promise<Result> {
  if (!isOneOf(TENDER_STATUSES, status)) return { ok: false, error: "Choose a status." };
  if ((status === "won" || status === "lost") && !result) return { ok: false, error: "Write the result: the award, the price or why it was lost." };
  const db = getDb();
  const [before] = await db.select().from(tenders).where(eq(tenders.reference, reference));
  if (!before) return { ok: false, error: "This record no longer exists." };
  const now = new Date();
  const decided = status === "won" || status === "lost" || status === "withdrawn";
  await db.update(tenders).set({
    status, result: result ?? before.result,
    submittedAt: status === "submitted" ? before.submittedAt ?? now : before.submittedAt,
    decidedAt: decided ? now : null,
  }).where(eq(tenders.id, before.id));
  await audit({ actorId, action: "tender.status", entityType: "tender", entityId: before.id, before: { status: before.status, result: before.result }, after: { status, result }, ip });
  return { ok: true };
}

export async function addTenderDocuments(reference: string, fileValues: FormDataEntryValue[], actorId: string, ip: string | null): Promise<Result> {
  const db = getDb();
  const [t] = await db.select({ id: tenders.id }).from(tenders).where(eq(tenders.reference, reference));
  if (!t) return { ok: false, error: "This record no longer exists." };
  const docs = await readDocuments(fileValues);
  if (!docs.ok) return { ok: false, error: docs.error.replace(/\{(\w+)\}/g, (_, k) => String(docs.values?.[k] ?? "")) };
  if (!docs.documents.length) return { ok: false, error: "Choose a file." };
  const staged = await storeDocuments(docs.documents);
  try {
    await db.insert(files).values(staged.map((f) => ({ ...f, entityType: TENDER_DOCUMENT, entityId: t.id, uploadedById: actorId })));
  } catch (error) {
    await discardStored(staged);
    throw error;
  }
  await audit({ actorId, action: "tender.documents", entityType: "tender", entityId: t.id, after: { files: staged.map((f) => f.originalName) }, ip });
  return { ok: true };
}

export async function listTenders(show: "open" | "closed" | "all") {
  const where = show === "all" ? undefined : show === "open" ? inArray(tenders.status, ["preparing", "submitted"]) : and(ne(tenders.status, "preparing"), ne(tenders.status, "submitted"));
  return getDb().select({ tender: tenders, assignedTo: users.fullName }).from(tenders).leftJoin(users, eq(users.id, tenders.assignedToId))
    .where(where).orderBy(show === "open" ? asc(tenders.closesAt) : desc(tenders.closesAt)).limit(200);
}

export async function getTender(reference: string) {
  const db = getDb();
  const [row] = await db.select({ tender: tenders, assignedTo: users.fullName, organisation: organisations.name }).from(tenders)
    .leftJoin(users, eq(users.id, tenders.assignedToId)).leftJoin(organisations, eq(organisations.id, tenders.organisationId))
    .where(eq(tenders.reference, reference));
  if (!row) return null;
  const documents = await db.select({ id: files.id, originalName: files.originalName, sizeBytes: files.sizeBytes, createdAt: files.createdAt })
    .from(files).where(and(eq(files.entityType, TENDER_DOCUMENT), eq(files.entityId, row.tender.id))).orderBy(files.createdAt);
  return { ...row.tender, assignedTo: row.assignedTo, organisation: row.organisation, documents };
}

export async function getTenderDocument(id: string) {
  if (!isUuid(id)) return null;
  const [file] = await getDb().select().from(files).where(and(eq(files.id, id), eq(files.entityType, TENDER_DOCUMENT)));
  return file ?? null;
}
