import Link from "next/link";
import { requireStaff } from "@/lib/auth/current";
import { TEXTS, type TextKey } from "@/lib/content/definitions";
import { getSettings } from "@/lib/content/settings";
import { SettingsForm } from "./form";

export default async function SettingsPage() {
  await requireStaff("content.manage");
  const s = await getSettings();
  const initial: Record<string, string> = {
    "seo.titleEn": s.seo.titleEn, "seo.titleMs": s.seo.titleMs, "seo.descriptionEn": s.seo.descriptionEn, "seo.descriptionMs": s.seo.descriptionMs, ga4: s.analytics.ga4,
  };
  for (const key of Object.keys(TEXTS) as TextKey[]) {
    initial[`${key}.en`] = s.texts.en[key] ?? TEXTS[key].en;
    initial[`${key}.ms`] = s.texts.ms[key] ?? TEXTS[key].ms;
  }
  s.sections.order.forEach((key, i) => {
    initial[`order.${key}`] = String(i + 1);
    if (!s.sections.hidden.includes(key)) initial[`show.${key}`] = "on";
  });
  for (const [key, link] of Object.entries(s.social)) initial[`social.${key}`] = link;
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <Link href="/admin/content" className="text-sm text-sky-800 underline">Back to content</Link>
        <h1 className="mt-2 text-2xl font-semibold">Homepage settings</h1>
      </div>
      <SettingsForm initial={initial} />
    </div>
  );
}
