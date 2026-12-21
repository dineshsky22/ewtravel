import type { Metadata } from "next";
import { Homepage } from "@/components/home/homepage";
import { getSettings } from "@/lib/content/settings";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  const [{ seo }, locale] = await Promise.all([getSettings(), getLocale()]);
  const title = pick(locale, seo.titleEn, seo.titleMs);
  const description = pick(locale, seo.descriptionEn, seo.descriptionMs);
  return { title, description, alternates: { canonical: "/" }, openGraph: { title, description, type: "website", url: "/" } };
}

export default function Home() {
  return <Homepage />;
}
