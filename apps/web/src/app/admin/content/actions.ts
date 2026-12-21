"use server";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions/auth";
import { getDb } from "@/db/client";
import { contentItems } from "@/db/schema";
import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/auth/current";
import { fromInputMY } from "@/lib/content/dates";
import { CONTENT_KINDS, isContentKind, SECTIONS, SOCIAL, TEXTS, type SectionKey, type TextKey } from "@/lib/content/definitions";
import { getSettings, saveSettings, type SettingsValue } from "@/lib/content/settings";
import { readSlug, readStatus, isUniqueViolation } from "@/lib/content/form";
import { requestInfo } from "@/lib/request-info";
import { savePublicImage } from "@/lib/storage";
import { checkLink, hasErrors, isUuid, text, type FieldErrors } from "@/lib/validate";

export async function saveContent(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("content.manage");
  const db = getDb();
  const givenId = text(form.get("id"));
  const [existing] = isUuid(givenId) ? await db.select().from(contentItems).where(eq(contentItems.id, givenId)) : [];
  if (givenId && !existing) return { message: "This item no longer exists." };
  const kind = existing?.kind ?? text(form.get("kind"));
  if (!isContentKind(kind)) return { message: "Unknown kind of content." };
  const shape = CONTENT_KINDS[kind];

  const errors: FieldErrors = {};
  const get = (name: string, max: number) => {
    const value = text(form.get(name));
    if (value.length > max) errors[name] = `Use at most ${max} characters.`;
    return value;
  };
  const titleEn = get("titleEn", 150);
  if (!titleEn) errors.titleEn = "Fill this in.";
  const titleMs = get("titleMs", 150);
  const summaryEn = get("summaryEn", 600);
  if (kind === "testimonial" && !summaryEn) errors.summaryEn = "Fill this in.";
  const summaryMs = get("summaryMs", 600);
  const bodyEn = kind === "article" ? get("bodyEn", 50_000) : "";
  if (kind === "article" && !bodyEn) errors.bodyEn = "Write the article.";
  const bodyMs = kind === "article" ? get("bodyMs", 50_000) : "";
  const slug = kind === "article" ? readSlug(form, titleEn, errors) : null;
  const linkUrl = shape.link ? checkLink(form.get("linkUrl"), errors, "linkUrl") : null;
  const position = Number.parseInt(text(form.get("position")) || "0", 10);
  if (!Number.isInteger(position) || position < 0 || position > 9999) errors.position = "Use a number from 0 to 9999.";
  const publishText = text(form.get("publishAt"));
  const expiresText = text(form.get("expiresAt"));
  const publishAt = fromInputMY(publishText);
  const expiresAt = fromInputMY(expiresText);
  if (publishText && !publishAt) errors.publishAt = "Enter a date and time.";
  if (expiresText && !expiresAt) errors.expiresAt = "Enter a date and time.";
  if (publishAt && expiresAt && expiresAt <= publishAt) errors.expiresAt = "This must be later than the publish time.";
  const status = readStatus(form);
  const values = {
    titleEn, titleMs, summaryEn, summaryMs, bodyEn, bodyMs, slug: slug ?? "", linkUrl: linkUrl ?? "", position: text(form.get("position")),
    publishAt: publishText, expiresAt: expiresText, status,
  };
  if (hasErrors(errors)) return { errors, values };

  const id = existing?.id ?? randomUUID();
  const image = shape.image ? await savePublicImage(form.get("image"), id, actor.id) : { ok: true as const, fileId: null };
  if (!image.ok) return { errors: { image: image.error }, values };
  const imageFileId = image.fileId ?? (form.get("removeImage") === "on" ? null : existing?.imageFileId ?? null);
  const row = {
    kind, status, titleEn, titleMs: titleMs || null, summaryEn: summaryEn || null, summaryMs: summaryMs || null,
    bodyEn: bodyEn || null, bodyMs: bodyMs || null, slug, imageFileId, linkUrl, position, publishAt, expiresAt,
  };
  try {
    if (existing) await db.update(contentItems).set(row).where(eq(contentItems.id, id));
    else await db.insert(contentItems).values({ id, ...row });
  } catch (error) {
    if (isUniqueViolation(error)) return { errors: { slug: "Another article already uses this page address." }, values };
    throw error;
  }
  await audit({
    actorId: actor.id, action: existing ? "content.updated" : "content.created", entityType: "content", entityId: id,
    before: existing && { status: existing.status, titleEn: existing.titleEn }, after: { kind, status, titleEn }, ip: (await requestInfo()).ip,
  });
  revalidatePath("/", "layout");
  redirect("/admin/content?saved=1");
}

export async function saveWebsiteSettings(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("content.manage");
  const errors: FieldErrors = {};
  const before = await getSettings();
  const get = (name: string, max: number) => {
    const value = text(form.get(name));
    if (value.length > max) errors[name] = `Use at most ${max} characters.`;
    return value;
  };

  const texts: SettingsValue["texts"] = { en: {}, ms: {} };
  for (const key of Object.keys(TEXTS) as TextKey[]) {
    for (const lang of ["en", "ms"] as const) {
      const value = get(`${key}.${lang}`, 300);
      // The box shows the default. Save only what staff changed, so a better default in the code still reaches the site.
      if (value && value !== TEXTS[key][lang]) texts[lang][key] = value;
    }
  }
  const order = SECTIONS.map((s, i) => ({ key: s.key as SectionKey, at: Number.parseInt(text(form.get(`order.${s.key}`)), 10) || i + 1 }))
    .sort((a, b) => a.at - b.at).map((s) => s.key);
  const hidden = SECTIONS.map((s) => s.key).filter((key) => form.get(`show.${key}`) !== "on");
  const social: Record<string, string> = {};
  for (const key of Object.keys(SOCIAL)) {
    const link = text(form.get(`social.${key}`));
    if (!link) continue;
    if (link.length > 300 || !link.startsWith("https://") || !URL.canParse(link)) errors[`social.${key}`] = "Use the full address, starting with https://.";
    social[key] = link;
  }
  const seo = {
    titleEn: get("seo.titleEn", 70) || before.seo.titleEn, titleMs: get("seo.titleMs", 70) || before.seo.titleMs,
    descriptionEn: get("seo.descriptionEn", 200) || before.seo.descriptionEn, descriptionMs: get("seo.descriptionMs", 200) || before.seo.descriptionMs,
  };
  const ga4 = text(form.get("ga4")).toUpperCase();
  if (ga4 && !/^G-[A-Z0-9]{4,20}$/.test(ga4)) errors.ga4 = "Use the measurement ID from Google Analytics, for example G-ABC1234567.";

  const values = Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === "string" && !e[0].startsWith("$")));
  if (hasErrors(errors)) return { errors, values, message: "Nothing is saved yet. Fix the marked boxes." };
  const after: SettingsValue = { texts, sections: { order, hidden }, social, seo, analytics: { ga4 } };
  await saveSettings(after, actor.id);
  await audit({ actorId: actor.id, action: "content.settings_updated", entityType: "settings", entityId: "website", before, after, ip: (await requestInfo()).ip });
  revalidatePath("/", "layout");
  return { success: "Saved. The website is updated.", values };
}
