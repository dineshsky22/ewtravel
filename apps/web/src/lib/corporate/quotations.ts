// Quotations: priced offers with versions. A new version never changes an earlier one, and the accepted
// version becomes a booking through the same booking tables as every other sale.
import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { bookingItems, bookings, enquiries, organisations, quotations, quotationVersions, travelRequests, users } from "@/db/schema";
import { audit } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth/service";
import { dateMY } from "@/lib/bookings/labels";
import { newBookingReference, newQuotationNumber } from "@/lib/bookings/reference";
import type { Snapshot } from "@/lib/bookings/service";
import { sendMail, siteUrl } from "@/lib/mailer";
import { formatMoney, parseMoney } from "@/lib/money";
import { createPdf, GREY } from "@/lib/pdf";
import type { RequestInfo } from "@/lib/request-info";
import { todayMY } from "@/lib/search";
import { text, type FieldErrors } from "@/lib/validate";
import { membershipFor, type Result } from "./accounts";
import type { QuotationLine } from "./labels";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function mail(message: Parameters<typeof sendMail>[0]) {
  try {
    await sendMail(message);
  } catch (error) {
    console.error(`[mail] Could not send "${message.subject}":`, error instanceof Error ? error.message : error);
  }
}

export type VersionInput = { title: string; lines: QuotationLine[]; validUntil: string; notes: string | null };

/** One line per item: "description | quantity | unit price". A line without a quantity counts once. */
export function linesToText(lines: QuotationLine[]) {
  return lines.map((l) => `${l.description} | ${l.quantity} | ${(l.unitAmount / 100).toFixed(2)}`).join("\n");
}

export function readVersionForm(form: FormData) {
  const errors: FieldErrors = {};
  const title = text(form.get("title")).replace(/\s+/g, " ");
  if (title.length < 3 || title.length > 200) errors.title = "Give the quotation a title, up to 200 characters.";
  const linesText = text(form.get("lines"));
  const lines: QuotationLine[] = [];
  linesText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((raw, i) => {
    const parts = raw.split("|").map((p) => p.trim());
    const [description = "", qty = "1", price = ""] = parts.length === 2 ? [parts[0], "1", parts[1]] : parts;
    const quantity = Number(qty);
    const unitAmount = parseMoney(price ?? "");
    if (!description || description.length > 300 || !/^\d{1,5}$/.test(qty) || quantity < 1 || unitAmount === null) {
      errors.lines ??= `Line ${i + 1} is not "description | quantity | unit price", for example "Return flights KUL-NRT | 12 | 2450.00".`;
      return;
    }
    lines.push({ description, quantity, unitAmount });
  });
  if (!lines.length && !errors.lines) errors.lines = "Add at least one line.";
  if (lines.length > 60) errors.lines = "Use at most 60 lines.";
  const validUntil = text(form.get("validUntil"));
  if (!DATE_RE.test(validUntil) || Number.isNaN(Date.parse(validUntil))) errors.validUntil = "Choose the last day the price holds.";
  else if (validUntil < todayMY()) errors.validUntil = "Choose today or a later day.";
  const notes = text(form.get("notes")).slice(0, 4000) || null;
  return { errors, values: { title, lines: linesText, validUntil, notes: notes ?? "" }, input: { title, lines, validUntil, notes } satisfies VersionInput };
}

const totalOf = (lines: QuotationLine[]) => lines.reduce((s, l) => s + l.quantity * l.unitAmount, 0);

/** Where a new quotation starts from: an approved travel request, or a quotation request sent from the website. */
export async function quotationSource(kind: "request" | "enquiry", reference: string) {
  const db = getDb();
  if (kind === "request") {
    const [r] = await db.select({ request: travelRequests, organisation: organisations.name, email: users.email, name: users.fullName }).from(travelRequests)
      .innerJoin(organisations, eq(organisations.id, travelRequests.organisationId)).innerJoin(users, eq(users.id, travelRequests.requestedById))
      .where(eq(travelRequests.reference, reference));
    if (!r) return null;
    const open = r.request.status === "approved" || r.request.status === "quoted";
    return {
      kind, reference, open, organisationId: r.request.organisationId, travelRequestId: r.request.id, enquiryId: null,
      contactName: r.name, contactEmail: r.email, label: `${r.organisation}: ${r.request.purpose}`,
      suggestedTitle: `${r.request.destination}, ${r.request.travellers} travellers`,
    };
  }
  const [e] = await db.select().from(enquiries).where(eq(enquiries.reference, reference));
  if (!e) return null;
  return {
    kind, reference, open: e.status !== "closed", organisationId: null, travelRequestId: null, enquiryId: e.id,
    contactName: e.contactName, contactEmail: e.email, label: `${e.organisationName ?? e.contactName}: ${e.destination}`,
    suggestedTitle: `${e.destination}, ${e.travellers} travellers`,
  };
}

export async function createQuotation(source: NonNullable<Awaited<ReturnType<typeof quotationSource>>>, input: VersionInput, actorId: string, ip: string | null) {
  if (!source.open) return { ok: false as const, error: source.kind === "request" ? "Only an approved request can get a quotation." : "This quotation request is closed." };
  const db = getDb();
  const total = totalOf(input.lines);
  for (let i = 0; i < 5; i++) {
    const number = newQuotationNumber();
    const saved = await db.transaction(async (tx) => {
      const [q] = await tx.insert(quotations).values({
        number, organisationId: source.organisationId, travelRequestId: source.travelRequestId, enquiryId: source.enquiryId,
        contactName: source.contactName, contactEmail: source.contactEmail, latestVersion: 1, createdById: actorId,
      }).onConflictDoNothing().returning({ id: quotations.id });
      if (!q) return undefined;
      await tx.insert(quotationVersions).values({ quotationId: q.id, version: 1, ...input, totalAmount: total, createdById: actorId });
      if (source.enquiryId) await tx.update(enquiries).set({ status: "in_progress", handledById: actorId }).where(and(eq(enquiries.id, source.enquiryId), eq(enquiries.status, "new")));
      return q;
    });
    if (saved) {
      await audit({ actorId, action: "quotation.create", entityType: "quotation", entityId: saved.id, after: { number, from: source.reference, total }, ip });
      return { ok: true as const, number };
    }
  }
  throw new Error("Could not create a unique number.");
}

/** A changed price or plan is a new version. The earlier ones stay exactly as they were. */
export async function addVersion(number: string, input: VersionInput, actorId: string, ip: string | null): Promise<Result> {
  const db = getDb();
  const total = totalOf(input.lines);
  const result = await db.transaction(async (tx) => {
    const [q] = await tx.select().from(quotations).where(eq(quotations.number, number)).for("update");
    if (!q) return { ok: false as const, error: "This quotation no longer exists." };
    if (q.status !== "draft" && q.status !== "sent") return { ok: false as const, error: "An accepted, declined or cancelled quotation cannot change." };
    const version = q.latestVersion + 1;
    await tx.insert(quotationVersions).values({ quotationId: q.id, version, ...input, totalAmount: total, createdById: actorId });
    await tx.update(quotations).set({ latestVersion: version, status: "draft" }).where(eq(quotations.id, q.id));
    return { ok: true as const, id: q.id, version };
  });
  if (!result.ok) return result;
  await audit({ actorId, action: "quotation.version", entityType: "quotation", entityId: result.id, after: { number, version: result.version, total }, ip });
  return { ok: true };
}

/** Sends the newest version. For an organisation it appears in their account; for others staff attach the PDF to their own email. */
export async function sendQuotation(number: string, actorId: string, ip: string | null): Promise<Result> {
  const db = getDb();
  const result = await db.transaction(async (tx) => {
    const [q] = await tx.select().from(quotations).where(eq(quotations.number, number)).for("update");
    if (!q) return { ok: false as const, error: "This quotation no longer exists." };
    if (q.status !== "draft") return { ok: false as const, error: q.status === "sent" ? "This version was already sent." : "This quotation is closed." };
    const latest = and(eq(quotationVersions.quotationId, q.id), eq(quotationVersions.version, q.latestVersion));
    const [current] = await tx.select({ validUntil: quotationVersions.validUntil }).from(quotationVersions).where(latest);
    if (!current) return { ok: false as const, error: "Add a version first." };
    if (current.validUntil < todayMY()) return { ok: false as const, error: "This version's price has expired. Add a new version." };
    const [v] = await tx.update(quotationVersions).set({ sentAt: new Date() }).where(latest).returning();
    if (!v) return { ok: false as const, error: "Add a version first." };
    await tx.update(quotations).set({ status: "sent" }).where(eq(quotations.id, q.id));
    if (q.travelRequestId) {
      await tx.update(travelRequests).set({ status: "quoted", quotedAt: sql`coalesce(${travelRequests.quotedAt}, now())`, handledById: actorId })
        .where(and(eq(travelRequests.id, q.travelRequestId), inArray(travelRequests.status, ["approved", "quoted"])));
    }
    if (q.enquiryId) await tx.update(enquiries).set({ status: "quoted", handledById: actorId }).where(eq(enquiries.id, q.enquiryId));
    return { ok: true as const, q, v };
  });
  if (!result.ok) return result;
  const { q, v } = result;
  await audit({ actorId, action: "quotation.sent", entityType: "quotation", entityId: q.id, after: { number, version: v.version, total: v.totalAmount }, ip });
  const link = q.organisationId ? `${siteUrl()}/account/organisation/quotations/${number}` : null;
  await mail({
    to: q.contactEmail,
    subject: `Quotation ${number} from EW Travel`,
    text: [
      `Hello ${q.contactName},`, "",
      `Here is our quotation ${number}, version ${v.version}: ${v.title}.`,
      `Total: ${formatMoney(v.totalAmount, v.currency)}`,
      `Valid until: ${dateMY(new Date(`${v.validUntil}T00:00:00+08:00`))}`, "",
      link ? `See it, download the PDF and accept it here:\n${link}` : "The PDF is attached to our email. Reply to accept it, or call us with any questions.",
      "", "EW Travel",
    ].join("\n"),
  });
  return { ok: true };
}

type Acceptor = { by: "customer"; user: AuthUser } | { by: "staff"; actor: AuthUser; note: string };

/**
 * Accepts the newest sent version and makes the booking in the same transaction, so a double click or two people
 * at once make one booking. Organisation members accept in their account; staff record an acceptance by email.
 */
export async function acceptQuotation(number: string, who: Acceptor, info: RequestInfo): Promise<{ ok: true; booking: string } | { ok: false; error: string }> {
  const db = getDb();
  const member = who.by === "customer" ? await membershipFor(who.user.id) : null;
  const actorId = who.by === "customer" ? who.user.id : who.actor.id;
  const result = await db.transaction(async (tx) => {
    const [q] = await tx.select().from(quotations).where(eq(quotations.number, number)).for("update");
    if (!q) return { ok: false as const, error: "This quotation was not found." };
    if (who.by === "customer") {
      if (!member || member.organisationId !== q.organisationId || !member.roles.some((r) => r !== "finance")) return { ok: false as const, error: "This quotation was not found." };
    }
    if (q.status === "accepted" && q.bookingId) {
      const [b] = await tx.select({ reference: bookings.reference }).from(bookings).where(eq(bookings.id, q.bookingId));
      return { ok: true as const, already: true, booking: b!.reference, q, v: null };
    }
    if (q.status !== "sent") return { ok: false as const, error: "This quotation is not open for acceptance." };
    const [v] = await tx.select().from(quotationVersions).where(and(eq(quotationVersions.quotationId, q.id), eq(quotationVersions.version, q.latestVersion), isNotNull(quotationVersions.sentAt)));
    if (!v) return { ok: false as const, error: "This quotation is not open for acceptance." };
    if (v.validUntil < todayMY()) return { ok: false as const, error: "This price has expired. Ask EW Travel for a new version." };
    const request = q.travelRequestId ? (await tx.select().from(travelRequests).where(eq(travelRequests.id, q.travelRequestId)))[0] : undefined;
    const enquiry = q.enquiryId ? (await tx.select().from(enquiries).where(eq(enquiries.id, q.enquiryId)))[0] : undefined;
    const startsOn = request?.departOn ?? enquiry?.departOn ?? v.validUntil;
    const customerId = request?.requestedById ?? enquiry?.userId ?? null;
    const lines = v.lines as QuotationLine[];
    const snapshot: Snapshot = {
      title: v.title,
      unitAmount: v.totalAmount,
      startsOn,
      inclusions: lines.map((l) => `${l.quantity} × ${l.description}`),
      cancellationPolicy: v.notes ?? "As in the quotation.",
      lines: lines.map((l, i) => ({ key: `line${i + 1}`, label: l.description, amount: l.unitAmount, quantity: l.quantity })),
    };
    let booking: { id: string; reference: string } | undefined;
    for (let i = 0; i < 5 && !booking; i++) {
      [booking] = await tx.insert(bookings).values({
        reference: newBookingReference(), customerId, createdByStaffId: who.by === "staff" ? who.actor.id : null,
        source: who.by === "staff" ? "staff" : "web", contactName: q.contactName, contactEmail: q.contactEmail,
        customerNote: `From quotation ${q.number} version ${v.version}`, status: "pending", currency: v.currency, totalAmount: v.totalAmount,
        organisationId: q.organisationId, quotationId: q.id, projectReference: request?.projectReference ?? null,
      }).onConflictDoNothing({ target: bookings.reference }).returning({ id: bookings.id, reference: bookings.reference });
    }
    if (!booking) throw new Error("Could not create a unique reference.");
    await tx.insert(bookingItems).values({
      bookingId: booking.id, type: "package", title: v.title, startsAt: new Date(`${startsOn}T00:00:00+08:00`),
      endsAt: request?.returnOn ? new Date(`${request.returnOn}T00:00:00+08:00`) : null,
      quantity: request?.travellers ?? enquiry?.travellers ?? 1, amount: v.totalAmount, snapshot,
    });
    const now = new Date();
    await tx.update(quotations).set({ status: "accepted", acceptedVersion: v.version, acceptedAt: now, acceptedById: who.by === "customer" ? who.user.id : null, bookingId: booking.id }).where(eq(quotations.id, q.id));
    if (request) await tx.update(travelRequests).set({ status: "booked", bookedAt: now }).where(eq(travelRequests.id, request.id));
    if (enquiry) await tx.update(enquiries).set({ status: "closed" }).where(eq(enquiries.id, enquiry.id));
    return { ok: true as const, already: false, booking: booking.reference, q, v };
  });
  if (!result.ok) return result;
  if (result.already) return { ok: true, booking: result.booking };
  const { q, v } = result;
  await audit({
    actorId, action: "quotation.accepted", entityType: "quotation", entityId: q.id,
    after: { number, version: v!.version, booking: result.booking, by: who.by, ...(who.by === "staff" ? { note: who.note } : {}) }, ip: info.ip,
  });
  await mail({
    to: q.contactEmail,
    subject: `Quotation ${number} accepted: booking ${result.booking}`,
    text: `Hello ${q.contactName},\n\nThank you. Quotation ${number} version ${v!.version} is accepted and your booking reference is ${result.booking}.\nWe will email you when everything is confirmed.\n\n${siteUrl()}/account/bookings/${result.booking}\n\nEW Travel`,
  });
  const team = process.env.CORPORATE_EMAIL?.trim();
  if (team) await mail({ to: team, subject: `Quotation ${number} accepted`, text: `Booking ${result.booking} was made from it.\n\n${siteUrl()}/admin/bookings/${result.booking}` });
  return { ok: true, booking: result.booking };
}

export async function declineQuotation(number: string, who: Acceptor, reason: string | null, info: RequestInfo): Promise<Result> {
  const db = getDb();
  const member = who.by === "customer" ? await membershipFor(who.user.id) : null;
  const [q] = await db.select().from(quotations).where(eq(quotations.number, number));
  if (!q || (who.by === "customer" && member?.organisationId !== q.organisationId)) return { ok: false, error: "This quotation was not found." };
  const [row] = await db.update(quotations).set({ status: "declined" }).where(and(eq(quotations.id, q.id), inArray(quotations.status, ["draft", "sent"]))).returning({ id: quotations.id });
  if (!row) return { ok: false, error: "This quotation is already closed." };
  // The request goes back to waiting for a quotation, so EW Travel can offer another.
  if (q.travelRequestId) await db.update(travelRequests).set({ status: "approved" }).where(and(eq(travelRequests.id, q.travelRequestId), eq(travelRequests.status, "quoted")));
  const actorId = who.by === "customer" ? who.user.id : who.actor.id;
  await audit({ actorId, action: "quotation.declined", entityType: "quotation", entityId: q.id, after: { number, reason, by: who.by }, ip: info.ip });
  const team = process.env.CORPORATE_EMAIL?.trim();
  if (team && who.by === "customer") await mail({ to: team, subject: `Quotation ${number} declined`, text: `Reason: ${reason ?? "not given"}\n\n${siteUrl()}/admin/quotations/${number}` });
  return { ok: true };
}

// ---------- Reading ----------

export async function listQuotations(show: "open" | "all" | "accepted") {
  const db = getDb();
  const where = show === "all" ? undefined : show === "accepted" ? eq(quotations.status, "accepted") : inArray(quotations.status, ["draft", "sent"]);
  return db.select({
    quotation: quotations, organisation: organisations.name, total: quotationVersions.totalAmount, currency: quotationVersions.currency, title: quotationVersions.title,
    validUntil: quotationVersions.validUntil,
  }).from(quotations)
    .leftJoin(organisations, eq(organisations.id, quotations.organisationId))
    .leftJoin(quotationVersions, and(eq(quotationVersions.quotationId, quotations.id), eq(quotationVersions.version, quotations.latestVersion)))
    .where(where).orderBy(desc(quotations.updatedAt)).limit(200);
}

export async function getQuotation(number: string) {
  const db = getDb();
  const [row] = await db.select({
    quotation: quotations, organisation: organisations.name, requestReference: travelRequests.reference, projectReference: travelRequests.projectReference,
    enquiryReference: enquiries.reference, bookingReference: bookings.reference, acceptedBy: users.fullName,
  }).from(quotations)
    .leftJoin(organisations, eq(organisations.id, quotations.organisationId))
    .leftJoin(travelRequests, eq(travelRequests.id, quotations.travelRequestId))
    .leftJoin(enquiries, eq(enquiries.id, quotations.enquiryId))
    .leftJoin(bookings, eq(bookings.id, quotations.bookingId))
    .leftJoin(users, eq(users.id, quotations.acceptedById))
    .where(eq(quotations.number, number));
  if (!row) return null;
  const versions = await db.select({ version: quotationVersions, by: users.fullName }).from(quotationVersions)
    .leftJoin(users, eq(users.id, quotationVersions.createdById))
    .where(eq(quotationVersions.quotationId, row.quotation.id)).orderBy(asc(quotationVersions.version));
  return {
    ...row.quotation, organisation: row.organisation, requestReference: row.requestReference, projectReference: row.projectReference,
    enquiryReference: row.enquiryReference, bookingReference: row.bookingReference, acceptedBy: row.acceptedBy,
    versions: versions.map((v) => ({ ...v.version, lines: v.version.lines as QuotationLine[], by: v.by })),
  };
}

export type QuotationDetail = NonNullable<Awaited<ReturnType<typeof getQuotation>>>;

/** Staff with corporate.manage see every quotation; organisation members see their organisation's sent versions. */
export async function canSeeQuotation(user: AuthUser, q: QuotationDetail) {
  if (user.kind === "staff") return user.permissions.has("corporate.manage");
  const member = await membershipFor(user.id);
  return !!member && member.organisationId === q.organisationId;
}

/** The PDF of one version, made from the saved version every time, so it always matches what was sent. */
export async function quotationPdf(q: QuotationDetail, version: QuotationDetail["versions"][number]) {
  const doc = await createPdf(`Quotation ${q.number} v${version.version}`);
  doc.write("EAST WEST TRAVEL SDN. BHD.", { size: 9, color: GREY });
  doc.write(`Quotation ${q.number}`, { size: 20, font: doc.bold });
  doc.write(`Version ${version.version}${version.sentAt ? `, sent ${dateMY(version.sentAt)}` : " (draft, not sent)"}`, { color: GREY });
  doc.gap(8);
  doc.row("For", q.organisation ? `${q.contactName}, ${q.organisation}` : q.contactName);
  doc.row("Email", q.contactEmail);
  if (q.requestReference) doc.row("Travel request", q.requestReference);
  if (q.projectReference) doc.row("Project reference", q.projectReference);
  if (q.enquiryReference) doc.row("Your request", q.enquiryReference);
  doc.row("Valid until", dateMY(new Date(`${version.validUntil}T00:00:00+08:00`)));
  doc.heading(version.title);
  for (const l of version.lines) {
    doc.row(`${l.quantity} × ${formatMoney(l.unitAmount, version.currency)}`, `${l.description}: ${formatMoney(l.quantity * l.unitAmount, version.currency)}`);
  }
  doc.gap(6);
  doc.row("Total", formatMoney(version.totalAmount, version.currency));
  if (version.notes) {
    doc.heading("Notes and terms");
    for (const p of version.notes.split(/\n+/)) doc.write(p);
  }
  if (q.versions.length > 1) {
    doc.heading("Versions");
    for (const v of q.versions) doc.row(`Version ${v.version}`, `${formatMoney(v.totalAmount, v.currency)}${v.sentAt ? `, sent ${dateMY(v.sentAt)}` : ", not sent"}${v.version === version.version ? " (this one)" : ""}`);
  }
  doc.gap(16);
  doc.write("Prices are in Malaysian ringgit and hold until the date above. A booking is confirmed only when every service is confirmed with the supplier.", { size: 9, color: GREY });
  doc.write("East West Travel Sdn. Bhd. | ewtravel.my", { size: 9, color: GREY });
  return doc.save();
}

/** Organisation members see only versions that were sent. */
export function sentVersions(q: QuotationDetail) {
  return q.versions.filter((v) => v.sentAt);
}

export async function quotationsForOrganisation(organisationId: string) {
  return getDb().select({ quotation: quotations, total: quotationVersions.totalAmount, currency: quotationVersions.currency, title: quotationVersions.title, validUntil: quotationVersions.validUntil })
    .from(quotations)
    .innerJoin(quotationVersions, and(eq(quotationVersions.quotationId, quotations.id), isNotNull(quotationVersions.sentAt),
      eq(quotationVersions.version, sql`(select max(v.version) from quotation_versions v where v.quotation_id = ${quotations.id} and v.sent_at is not null)`)))
    .where(eq(quotations.organisationId, organisationId)).orderBy(desc(quotations.updatedAt));
}

export async function quotationsForEnquiry(enquiryId: string) {
  return getDb().select({ number: quotations.number, status: quotations.status, latestVersion: quotations.latestVersion }).from(quotations)
    .where(eq(quotations.enquiryId, enquiryId)).orderBy(asc(quotations.createdAt));
}
