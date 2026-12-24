// SOS numbers: emergency services and Malaysian embassies by country, plus EW Travel's own support line.
// Nothing is shown to the public unless staff published it with its official source and the day they checked it.
import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { embassies, emergencyContacts, siteSettings, sosCountries } from "@/db/schema";
import { audit } from "@/lib/audit";
import type { AuthUser } from "@/lib/auth/service";
import { isCountry } from "@/lib/countries";
import { todayMY } from "@/lib/search";
import { text, type FieldErrors } from "@/lib/validate";

export const SOS_SERVICES = [
  ["general", "Emergency (all services)"],
  ["police", "Police"],
  ["ambulance", "Ambulance"],
  ["fire", "Fire and rescue"],
  ["tourist_police", "Tourist police"],
  ["other", "Other help line"],
] as const;
export type SosService = (typeof SOS_SERVICES)[number][0];
export const serviceLabel = (s: string) => SOS_SERVICES.find(([k]) => k === s)?.[1] ?? s;

/** A number checked more than this many days ago is flagged for staff to check again. */
export const RECHECK_DAYS = 365;

const names = new Intl.DisplayNames(["en"], { type: "region" });
const namesMs = new Intl.DisplayNames(["ms"], { type: "region" });
export const countryName = (code: string, locale: "en" | "ms" = "en") => (locale === "ms" ? namesMs : names).of(code) ?? code;

/** Digits and a leading + only, for a tel: link. */
export const dialString = (number: string) => number.replace(/[^\d+]/g, "");

export type PublicContact = { service: string; label: string; number: string; note: string | null; sourceName: string; sourceUrl: string; verifiedOn: string };
export type PublicEmbassy = {
  name: string; city: string; address: string | null; phone: string | null; emergencyPhone: string | null; email: string | null;
  website: string | null; sourceName: string; sourceUrl: string; verifiedOn: string;
};
export type PublicCountry = { code: string; name: string; nameMs: string; safetyInfo: string; safetyInfoMs: string; contacts: PublicContact[]; embassies: PublicEmbassy[] };

/** Every published country with only its published numbers and embassies. Used by the website and the apps. */
export async function publicSos(): Promise<PublicCountry[]> {
  const db = getDb();
  const [countries, contacts, missions] = await Promise.all([
    db.select().from(sosCountries).where(eq(sosCountries.isPublished, true)),
    db.select().from(emergencyContacts).where(eq(emergencyContacts.isPublished, true)).orderBy(asc(emergencyContacts.sortOrder), asc(emergencyContacts.createdAt)),
    db.select().from(embassies).where(eq(embassies.isPublished, true)).orderBy(asc(embassies.city)),
  ]);
  return countries.map((c) => ({
    code: c.code, name: countryName(c.code), nameMs: countryName(c.code, "ms"), safetyInfo: c.safetyInfo, safetyInfoMs: c.safetyInfoMs,
    contacts: contacts.filter((n) => n.countryCode === c.code).map((n) => ({
      service: n.service, label: n.label, number: n.number, note: n.note, sourceName: n.sourceName!, sourceUrl: n.sourceUrl!, verifiedOn: n.verifiedOn!,
    })),
    embassies: missions.filter((e) => e.countryCode === c.code).map((e) => ({
      name: e.name, city: e.city, address: e.address, phone: e.phone, emergencyPhone: e.emergencyPhone, email: e.email, website: e.website,
      sourceName: e.sourceName!, sourceUrl: e.sourceUrl!, verifiedOn: e.verifiedOn!,
    })),
  })).filter((c) => c.contacts.length > 0).sort((a, b) => (a.code === "MY" ? -1 : b.code === "MY" ? 1 : a.name.localeCompare(b.name)));
}

// ---------- EW Travel support ----------

export type SupportValue = { phone: string; whatsapp: string; email: string; hours: string };
const SUPPORT_KEY = "sos_support";

export async function getSupport(): Promise<SupportValue> {
  const [row] = await getDb().select({ value: siteSettings.value }).from(siteSettings).where(eq(siteSettings.key, SUPPORT_KEY));
  return { phone: "", whatsapp: "", email: "", hours: "", ...(row?.value as Partial<SupportValue> | undefined) };
}

export async function saveSupport(value: SupportValue, actor: AuthUser, ip: string | null) {
  await getDb().insert(siteSettings).values({ key: SUPPORT_KEY, value, updatedById: actor.id })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedById: actor.id, updatedAt: new Date() } });
  await audit({ actorId: actor.id, action: "sos.support_saved", entityType: "site_setting", entityId: SUPPORT_KEY, after: value, ip });
}

// ---------- Staff ----------

export async function listSosCountries() {
  const db = getDb();
  const rows = await db.select({
    code: sosCountries.code, isPublished: sosCountries.isPublished,
    contacts: sql<number>`(select count(*) from ${emergencyContacts} where ${emergencyContacts.countryCode} = ${sosCountries.code})`.mapWith(Number),
    published: sql<number>`(select count(*) from ${emergencyContacts} where ${emergencyContacts.countryCode} = ${sosCountries.code} and ${emergencyContacts.isPublished})`.mapWith(Number),
    embassies: sql<number>`(select count(*) from ${embassies} where ${embassies.countryCode} = ${sosCountries.code})`.mapWith(Number),
    oldest: sql<string | null>`(select min(${emergencyContacts.verifiedOn})::text from ${emergencyContacts} where ${emergencyContacts.countryCode} = ${sosCountries.code} and ${emergencyContacts.isPublished})`,
  }).from(sosCountries);
  return rows.map((r) => ({ ...r, name: countryName(r.code) })).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getSosCountry(code: string) {
  const db = getDb();
  const [country] = await db.select().from(sosCountries).where(eq(sosCountries.code, code));
  if (!country) return null;
  const [contacts, missions] = await Promise.all([
    db.select().from(emergencyContacts).where(eq(emergencyContacts.countryCode, code)).orderBy(asc(emergencyContacts.sortOrder), asc(emergencyContacts.createdAt)),
    db.select().from(embassies).where(eq(embassies.countryCode, code)).orderBy(asc(embassies.city)),
  ]);
  return { ...country, name: countryName(code), contacts, embassies: missions };
}

export function isStale(verifiedOn: string | null, today = todayMY()) {
  if (!verifiedOn) return false;
  return (Date.parse(today) - Date.parse(verifiedOn)) / 86_400_000 > RECHECK_DAYS;
}

export async function addSosCountry(code: string, actor: AuthUser, ip: string | null) {
  if (!isCountry(code)) return { ok: false as const, error: "Choose a country." };
  const [row] = await getDb().insert(sosCountries).values({ code, updatedById: actor.id }).onConflictDoNothing().returning({ code: sosCountries.code });
  if (row) await audit({ actorId: actor.id, action: "sos.country_added", entityType: "sos_country", entityId: code, ip });
  return { ok: true as const };
}

export async function saveSosCountry(code: string, input: { safetyInfo: string; safetyInfoMs: string; isPublished: boolean }, actor: AuthUser, ip: string | null) {
  await getDb().update(sosCountries).set({ ...input, updatedById: actor.id }).where(eq(sosCountries.code, code));
  await audit({ actorId: actor.id, action: "sos.country_saved", entityType: "sos_country", entityId: code, after: { isPublished: input.isPublished }, ip });
}

const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const PHONE = /^\+?[0-9][0-9 ()-]{1,24}$/;

/** Reads the source fields every published row needs, and refuses to publish without them. */
function readSource(form: FormData, errors: FieldErrors) {
  const sourceName = text(form.get("sourceName")).slice(0, 200) || null;
  const sourceUrl = text(form.get("sourceUrl")) || null;
  const verifiedOn = text(form.get("verifiedOn")) || null;
  const isPublished = form.get("isPublished") === "on";
  if (sourceUrl && !(sourceUrl.startsWith("https://") && URL.canParse(sourceUrl) && sourceUrl.length <= 500)) errors.sourceUrl = "Use the official page's address, starting with https://.";
  if (verifiedOn && (!isDay(verifiedOn) || verifiedOn > todayMY())) errors.verifiedOn = "Choose the day you checked it, today or earlier.";
  if (isPublished) {
    if (!sourceName) errors.sourceName = "Name the official source before publishing.";
    if (!sourceUrl) errors.sourceUrl ??= "Give the official page before publishing.";
    if (!verifiedOn) errors.verifiedOn ??= "Give the day you checked it before publishing.";
  }
  return { sourceName, sourceUrl, verifiedOn, isPublished };
}

export function readContact(form: FormData) {
  const errors: FieldErrors = {};
  const service = SOS_SERVICES.find(([k]) => k === text(form.get("service")))?.[0];
  if (!service) errors.service = "Choose the service.";
  const label = text(form.get("label")).slice(0, 100) || serviceLabel(service ?? "other");
  const number = text(form.get("number"));
  if (!PHONE.test(number)) errors.number = "Enter the number as it is dialled, for example 999 or +65 6235 0111.";
  const note = text(form.get("note")).slice(0, 300) || null;
  const sortOrder = Math.min(99, Math.max(0, Number.parseInt(text(form.get("sortOrder")) || "0", 10) || 0));
  const source = readSource(form, errors);
  return { errors, value: { service: service ?? "other", label, number, note, sortOrder, ...source } };
}

export function readEmbassy(form: FormData) {
  const errors: FieldErrors = {};
  const name = text(form.get("name")).slice(0, 200);
  const city = text(form.get("city")).slice(0, 100);
  if (name.length < 3) errors.name = "Enter the mission's name, for example Embassy of Malaysia.";
  if (city.length < 2) errors.city = "Enter the city.";
  const phone = text(form.get("phone")) || null;
  const emergencyPhone = text(form.get("emergencyPhone")) || null;
  if (phone && !PHONE.test(phone)) errors.phone = "Enter the number as it is dialled, with the country code.";
  if (emergencyPhone && !PHONE.test(emergencyPhone)) errors.emergencyPhone = "Enter the number as it is dialled, with the country code.";
  const email = text(form.get("email")) || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter an email address.";
  const website = text(form.get("website")) || null;
  if (website && !(website.startsWith("https://") && URL.canParse(website))) errors.website = "Use an address that starts with https://.";
  const address = text(form.get("address")).slice(0, 400) || null;
  const source = readSource(form, errors);
  if (source.isPublished && !phone && !emergencyPhone) errors.phone = "Give at least one number before publishing.";
  return { errors, value: { name, city, address, phone, emergencyPhone, email, website, ...source } };
}

type ContactValue = ReturnType<typeof readContact>["value"];
type EmbassyValue = ReturnType<typeof readEmbassy>["value"];

export async function saveContact(code: string, id: string | null, value: ContactValue, actor: AuthUser, ip: string | null) {
  const db = getDb();
  const set = { ...value, service: value.service as SosService, updatedById: actor.id };
  const [row] = id
    ? await db.update(emergencyContacts).set(set).where(and(eq(emergencyContacts.id, id), eq(emergencyContacts.countryCode, code))).returning({ id: emergencyContacts.id })
    : await db.insert(emergencyContacts).values({ ...set, countryCode: code }).returning({ id: emergencyContacts.id });
  if (!row) return false;
  await audit({ actorId: actor.id, action: id ? "sos.number_changed" : "sos.number_added", entityType: "emergency_contact", entityId: row.id, after: { code, ...value }, ip });
  return true;
}

export async function saveEmbassy(code: string, id: string | null, value: EmbassyValue, actor: AuthUser, ip: string | null) {
  const db = getDb();
  const set = { ...value, updatedById: actor.id };
  const [row] = id
    ? await db.update(embassies).set(set).where(and(eq(embassies.id, id), eq(embassies.countryCode, code))).returning({ id: embassies.id })
    : await db.insert(embassies).values({ ...set, countryCode: code }).returning({ id: embassies.id });
  if (!row) return false;
  await audit({ actorId: actor.id, action: id ? "sos.embassy_changed" : "sos.embassy_added", entityType: "embassy", entityId: row.id, after: { code, ...value }, ip });
  return true;
}

export async function removeSosRow(kind: "contact" | "embassy", code: string, id: string, actor: AuthUser, ip: string | null) {
  const db = getDb();
  const [row] = kind === "contact"
    ? await db.delete(emergencyContacts).where(and(eq(emergencyContacts.id, id), eq(emergencyContacts.countryCode, code))).returning()
    : await db.delete(embassies).where(and(eq(embassies.id, id), eq(embassies.countryCode, code))).returning();
  if (row) await audit({ actorId: actor.id, action: kind === "contact" ? "sos.number_removed" : "sos.embassy_removed", entityType: kind === "contact" ? "emergency_contact" : "embassy", entityId: id, before: row, ip });
}
