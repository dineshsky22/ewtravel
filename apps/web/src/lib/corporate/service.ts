// Corporate and government quotation requests: saving them from the business page, and the staff side.
import "server-only";
import { and, count, desc, eq, gt, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import { enquiries, files, products, productTranslations, users } from "@/db/schema";
import { audit } from "@/lib/audit";
import { newEnquiryReference } from "@/lib/bookings/reference";
import { makeT, type Locale } from "@/lib/i18n";
import { sendMail, siteUrl } from "@/lib/mailer";
import type { RequestInfo } from "@/lib/request-info";
import { todayMY } from "@/lib/search";
import { ENQUIRY_DOCUMENT, discardStored, readDocuments, storeDocuments } from "@/lib/storage";
import { checkEmail, checkName, checkPhone, isUuid, text, type FieldErrors } from "@/lib/validate";
import { ORGANISATION_TYPES, TRAVEL_TYPES, isOneOf, labelOf, type EnquiryStatus, type OrganisationType, type TravelType } from "./labels";

/** Requests from one address in an hour. Enough for a real office, not for a script. */
const HOURLY_LIMIT = 5;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type EnquiryInput = {
  organisationName: string; organisationType: OrganisationType; contactName: string; jobTitle: string | null;
  email: string; phone: string; travelType: TravelType; destination: string; departOn: string | null; returnOn: string | null;
  travellers: number; details: string; submissionKey: string;
};

function limited(value: unknown, errors: FieldErrors, field: string, max: number, missing?: string): string {
  const v = text(value).replace(/[ \t]+/g, " ");
  if (!v && missing) errors[field] = missing;
  else if (v.length > max) errors[field] = `Use at most ${max} characters.`;
  return v;
}

function readDate(value: unknown, errors: FieldErrors, field: string): string | null {
  const v = text(value);
  if (!v) return null;
  if (!DATE_RE.test(v) || Number.isNaN(Date.parse(v))) errors[field] = "Enter a valid date.";
  else if (v < todayMY()) errors[field] = "Choose a date from today onwards.";
  return v;
}

/** Reads the form. Error messages are English keys, translated by the caller. */
export function readEnquiryForm(form: FormData) {
  const errors: FieldErrors = {};
  const organisationName = limited(form.get("organisationName"), errors, "organisationName", 200, "Enter the name of your organisation.");
  const organisationType = text(form.get("organisationType"));
  if (!isOneOf(ORGANISATION_TYPES, organisationType)) errors.organisationType = "Choose the type of organisation.";
  const contactName = checkName(form.get("contactName"), errors, "contactName");
  const jobTitle = limited(form.get("jobTitle"), errors, "jobTitle", 120) || null;
  const email = checkEmail(form.get("email"), errors);
  const phone = checkPhone(form.get("phone"), errors) ?? "";
  if (!phone && !errors.phone) errors.phone = "Enter a phone number so we can reach you.";
  const travelType = text(form.get("travelType"));
  if (!isOneOf(TRAVEL_TYPES, travelType)) errors.travelType = "Choose the kind of travel.";
  const destination = limited(form.get("destination"), errors, "destination", 200, "Enter where you are travelling to.");
  const departOn = readDate(form.get("departOn"), errors, "departOn");
  const returnOn = readDate(form.get("returnOn"), errors, "returnOn");
  if (departOn && returnOn && !errors.departOn && !errors.returnOn && returnOn < departOn) errors.returnOn = "The return date must be on or after the departure date.";
  const travellersText = text(form.get("travellers"));
  const travellers = Number(travellersText);
  if (!/^\d{1,4}$/.test(travellersText) || travellers < 1) errors.travellers = "Enter the number of travellers, from 1 to 9999.";
  const details = text(form.get("details")).slice(0, 5000);
  if (details.length < 10) errors.details = "Tell us a little about the trip: who is travelling, the purpose and anything you need.";
  if (form.get("consent") !== "on") errors.consent = "Please agree so we can use these details to prepare your quotation.";
  const submissionKey = text(form.get("submissionKey"));

  const values = {
    organisationName, organisationType, contactName, jobTitle: jobTitle ?? "", email, phone, travelType, destination,
    departOn: departOn ?? "", returnOn: returnOn ?? "", travellers: travellersText, details,
  };
  const input: EnquiryInput = {
    organisationName, organisationType: organisationType as OrganisationType, contactName, jobTitle, email, phone,
    travelType: travelType as TravelType, destination, departOn, returnOn, travellers, details,
    submissionKey: isUuid(submissionKey) ? submissionKey : crypto.randomUUID(),
  };
  return { errors, values, input };
}

export type CreateResult =
  | { ok: true; reference: string }
  | { ok: false; error: string; values?: Record<string, string | number>; field?: string };

/** Saves a request with its documents and emails the acknowledgement. A repeated submission gives the first reference. */
export async function createEnquiry(
  input: EnquiryInput, fileValues: FormDataEntryValue[], locale: Locale, userId: string | null, info: RequestInfo,
): Promise<CreateResult> {
  const db = getDb();
  const earlier = async () => (await db.select({ reference: enquiries.reference }).from(enquiries).where(eq(enquiries.submissionKey, input.submissionKey)))[0]?.reference;
  const already = await earlier();
  if (already) return { ok: true, reference: already };

  if (info.ip) {
    const [recent] = await db.select({ n: count() }).from(enquiries)
      .where(and(eq(enquiries.ip, info.ip), gt(enquiries.createdAt, new Date(Date.now() - 60 * 60 * 1000))));
    if ((recent?.n ?? 0) >= HOURLY_LIMIT) return { ok: false, error: "We have received several requests from you in the last hour. Please wait a while, or call us." };
  }

  const docs = await readDocuments(fileValues);
  if (!docs.ok) return { ok: false, error: docs.error, values: docs.values, field: "documents" };
  const staged = await storeDocuments(docs.documents);

  let saved: { id: string; reference: string } | undefined;
  try {
    for (let i = 0; i < 5 && !saved; i++) {
      saved = await db.transaction(async (tx) => {
        const [row] = await tx.insert(enquiries).values({ ...input, reference: newEnquiryReference(), locale, userId, ip: info.ip })
          .onConflictDoNothing({ target: enquiries.reference }).returning({ id: enquiries.id, reference: enquiries.reference });
        if (!row) return undefined;
        if (staged.length) {
          await tx.insert(files).values(staged.map((f) => ({ ...f, entityType: ENQUIRY_DOCUMENT, entityId: row.id, uploadedById: userId })));
        }
        return row;
      });
    }
    if (!saved) throw new Error("Could not create a unique reference.");
  } catch (error) {
    await discardStored(staged);
    // Two clicks at once: the other one was saved.
    const other = await earlier();
    if (other) return { ok: true, reference: other };
    throw error;
  }

  await audit({ actorId: userId, action: "enquiry.create", entityType: "enquiry", entityId: saved.id, after: { reference: saved.reference, files: staged.length }, ip: info.ip });
  await sendAcknowledgement(input, saved.reference, staged.map((f) => f.originalName), locale);
  return { ok: true, reference: saved.reference };
}

async function mail(message: Parameters<typeof sendMail>[0]) {
  try {
    await sendMail(message);
  } catch (error) {
    console.error(`[mail] Could not send "${message.subject}":`, error instanceof Error ? error.message : error);
  }
}

async function sendAcknowledgement(input: EnquiryInput, reference: string, fileNames: string[], locale: Locale) {
  const t = makeT(locale);
  const dates = [input.departOn, input.returnOn].filter(Boolean).join(" – ");
  const lines = [
    t("Dear {name},", { name: input.contactName }),
    "",
    t("Thank you for your quotation request. Your reference is {reference}.", { reference }),
    t("Our corporate team will contact you about your quotation. Please quote the reference when you reply or call."),
    "",
    t("What you sent us:"),
    `${t("Organisation")}: ${input.organisationName}`,
    `${t("Travel")}: ${t(labelOf(TRAVEL_TYPES, input.travelType))}`,
    `${t("Destination")}: ${input.destination}`,
    ...(dates ? [`${t("Dates")}: ${dates}`] : []),
    `${t("Travellers")}: ${input.travellers}`,
    `${t("Documents")}: ${fileNames.length ? fileNames.join(", ") : t("none")}`,
    "",
    t("Corporate travel: {link}", { link: `${siteUrl()}/corporate` }),
    "EW Travel",
  ];
  await mail({ to: input.email, subject: t("We received your quotation request {reference}", { reference }), text: lines.join("\n") });
  const team = process.env.CORPORATE_EMAIL?.trim();
  if (team) {
    await mail({
      to: team,
      subject: `New quotation request ${reference} from ${input.organisationName}`,
      text: `${input.contactName} (${input.email}, ${input.phone}) sent a quotation request.\n\n${siteUrl()}/admin/enquiries/${reference}`,
    });
  }
}

// ---------- Package quotes and enquiries ----------

/** Reads the short form on a package page. Error messages are English keys. */
export function readPackageEnquiry(form: FormData) {
  const errors: FieldErrors = {};
  const contactName = checkName(form.get("contactName"), errors, "contactName");
  const email = checkEmail(form.get("email"), errors);
  const phone = checkPhone(form.get("phone"), errors) ?? "";
  if (!phone && !errors.phone) errors.phone = "Enter a phone number so we can reach you.";
  const departOn = readDate(form.get("departOn"), errors, "departOn");
  const travellersText = text(form.get("travellers"));
  const travellers = Number(travellersText);
  if (!/^\d{1,4}$/.test(travellersText) || travellers < 1) errors.travellers = "Enter the number of travellers, from 1 to 9999.";
  const details = text(form.get("details")).slice(0, 5000);
  if (form.get("consent") !== "on") errors.consent = "Please agree so we can use these details to prepare your quotation.";
  const productId = text(form.get("productId"));
  const key = text(form.get("submissionKey"));
  return {
    errors,
    values: { contactName, email, phone, departOn: departOn ?? "", travellers: travellersText, details },
    input: { productId, contactName, email, phone, departOn, travellers, details, submissionKey: isUuid(key) ? key : crypto.randomUUID() },
  };
}

export async function createPackageEnquiry(
  input: ReturnType<typeof readPackageEnquiry>["input"], locale: Locale, userId: string | null, info: RequestInfo,
): Promise<CreateResult> {
  const db = getDb();
  const [already] = await db.select({ reference: enquiries.reference }).from(enquiries).where(eq(enquiries.submissionKey, input.submissionKey));
  if (already) return { ok: true, reference: already.reference };
  const [product] = isUuid(input.productId)
    ? await db.select({ id: products.id, slug: products.slug, title: productTranslations.title }).from(products)
      .innerJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, "en")))
      .where(and(eq(products.id, input.productId), eq(products.status, "published")))
    : [];
  if (!product) return { ok: false, error: "This package is no longer available." };
  if (info.ip) {
    const [recent] = await db.select({ n: count() }).from(enquiries)
      .where(and(eq(enquiries.ip, info.ip), gt(enquiries.createdAt, new Date(Date.now() - 60 * 60 * 1000))));
    if ((recent?.n ?? 0) >= HOURLY_LIMIT) return { ok: false, error: "We have received several requests from you in the last hour. Please wait a while, or call us." };
  }
  let saved: { id: string; reference: string } | undefined;
  for (let i = 0; i < 5 && !saved; i++) {
    [saved] = await db.insert(enquiries).values({
      reference: newEnquiryReference(), kind: "package", productId: product.id, contactName: input.contactName, email: input.email, phone: input.phone,
      destination: product.title, departOn: input.departOn, travellers: input.travellers, details: input.details || "(no message)",
      locale, userId, submissionKey: input.submissionKey, ip: info.ip,
    }).onConflictDoNothing().returning({ id: enquiries.id, reference: enquiries.reference });
    if (!saved) {
      const [same] = await db.select({ reference: enquiries.reference }).from(enquiries).where(eq(enquiries.submissionKey, input.submissionKey));
      if (same) return { ok: true, reference: same.reference };
    }
  }
  if (!saved) throw new Error("Could not create a unique reference.");
  await audit({ actorId: userId, action: "enquiry.create", entityType: "enquiry", entityId: saved.id, after: { reference: saved.reference, product: product.id }, ip: info.ip });
  const t = makeT(locale);
  await mail({
    to: input.email,
    subject: t("We received your quotation request {reference}", { reference: saved.reference }),
    text: [
      t("Dear {name},", { name: input.contactName }), "",
      t("Thank you for your quotation request. Your reference is {reference}.", { reference: saved.reference }),
      t("Our team will send you a quotation for {package}. Please quote the reference when you reply or call.", { package: product.title }), "",
      `${siteUrl()}/products/${product.slug}`, "EW Travel",
    ].join("\n"),
  });
  const team = process.env.CORPORATE_EMAIL?.trim();
  if (team) await mail({ to: team, subject: `New package request ${saved.reference}: ${product.title}`, text: `${input.contactName} (${input.email}, ${input.phone}).\n\n${siteUrl()}/admin/enquiries/${saved.reference}` });
  return { ok: true, reference: saved.reference };
}

// ---------- Staff ----------

export async function listEnquiries(status: EnquiryStatus | "open" | "all") {
  const db = getDb();
  const where = status === "all" ? undefined
    : status === "open" ? inArray(enquiries.status, ["new", "in_progress"])
    : eq(enquiries.status, status);
  const docs = db.select({ entityId: files.entityId, n: count().as("n") }).from(files)
    .where(eq(files.entityType, ENQUIRY_DOCUMENT)).groupBy(files.entityId).as("docs");
  return db.select({
    reference: enquiries.reference, status: enquiries.status, kind: enquiries.kind, organisationName: enquiries.organisationName,
    contactName: enquiries.contactName, travelType: enquiries.travelType, destination: enquiries.destination,
    travellers: enquiries.travellers, createdAt: enquiries.createdAt, files: docs.n,
  }).from(enquiries).leftJoin(docs, eq(docs.entityId, enquiries.id)).where(where).orderBy(desc(enquiries.createdAt)).limit(200);
}

export async function getEnquiry(reference: string) {
  const db = getDb();
  const [row] = await db.select({ enquiry: enquiries, handledBy: users.fullName, productSlug: products.slug }).from(enquiries)
    .leftJoin(users, eq(users.id, enquiries.handledById)).leftJoin(products, eq(products.id, enquiries.productId)).where(eq(enquiries.reference, reference));
  if (!row) return null;
  const documents = await db.select({ id: files.id, originalName: files.originalName, sizeBytes: files.sizeBytes, mimeType: files.mimeType })
    .from(files).where(and(eq(files.entityType, ENQUIRY_DOCUMENT), eq(files.entityId, row.enquiry.id))).orderBy(files.createdAt);
  return { ...row.enquiry, handledBy: row.handledBy, productSlug: row.productSlug, documents };
}

export async function getEnquiryDocument(id: string) {
  if (!isUuid(id)) return null;
  const [file] = await getDb().select().from(files).where(and(eq(files.id, id), eq(files.entityType, ENQUIRY_DOCUMENT)));
  return file ?? null;
}

export async function updateEnquiry(reference: string, status: EnquiryStatus, staffNote: string | null, actorId: string, ip: string | null) {
  const db = getDb();
  const [before] = await db.select({ id: enquiries.id, status: enquiries.status, staffNote: enquiries.staffNote }).from(enquiries).where(eq(enquiries.reference, reference));
  if (!before) return false;
  await db.update(enquiries).set({ status, staffNote, handledById: actorId }).where(eq(enquiries.id, before.id));
  await audit({ actorId, action: "enquiry.update", entityType: "enquiry", entityId: before.id, before: { status: before.status, staffNote: before.staffNote }, after: { status, staffNote }, ip });
  return true;
}
