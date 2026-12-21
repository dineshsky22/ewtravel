// Homepage texts, section order, social links, SEO and analytics. Staff change them in /admin/content/settings;
// the values here are used until they do.
import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "@/db/client";
import { siteSettings } from "@/db/schema";
import type { Locale } from "@/lib/i18n";
import { SECTIONS, TEXTS, type SectionKey, type TextKey } from "./definitions";

export type SettingsValue = {
  texts: { en: Partial<Record<TextKey, string>>; ms: Partial<Record<TextKey, string>> };
  sections: { order: SectionKey[]; hidden: SectionKey[] };
  social: Record<string, string>;
  seo: { titleEn: string; titleMs: string; descriptionEn: string; descriptionMs: string };
  analytics: { ga4: string };
};

const DEFAULTS: SettingsValue = {
  texts: { en: {}, ms: {} },
  sections: { order: SECTIONS.map((s) => s.key), hidden: [] },
  social: {},
  seo: {
    titleEn: "EW Travel | Flights, hotels, packages, activities and transport",
    titleMs: "EW Travel | Penerbangan, hotel, pakej, aktiviti dan pengangkutan",
    descriptionEn: "Search and book flights, hotels, holiday packages, activities and transport with EW Travel, Malaysia.",
    descriptionMs: "Cari dan tempah penerbangan, hotel, pakej percutian, aktiviti dan pengangkutan dengan EW Travel, Malaysia.",
  },
  analytics: { ga4: "" },
};

const KEY = "website";

export const getSettings = cache(async (): Promise<SettingsValue> => {
  const [row] = await getDb().select({ value: siteSettings.value }).from(siteSettings).where(eq(siteSettings.key, KEY));
  const saved = { ...DEFAULTS, ...(row?.value as Partial<SettingsValue> | undefined) };
  // A section added to the code later still shows, after the ones staff have ordered.
  const known = SECTIONS.map((s) => s.key);
  const order = [...saved.sections.order.filter((k) => known.includes(k)), ...known.filter((k) => !saved.sections.order.includes(k))];
  return { ...saved, sections: { ...saved.sections, order } };
});

export async function saveSettings(value: SettingsValue, userId: string) {
  await getDb().insert(siteSettings).values({ key: KEY, value, updatedById: userId })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedById: userId, updatedAt: new Date() } });
}

/** Reads one homepage text. An empty Malay text falls back to the English one staff wrote, then to the default. */
export function textReader(settings: SettingsValue, locale: Locale) {
  return (key: TextKey): string => {
    const { en, ms } = settings.texts;
    if (locale === "ms") return ms[key] || en[key] || TEXTS[key].ms;
    return en[key] || TEXTS[key].en;
  };
}
