import Link from "next/link";
import { Analytics } from "@/components/analytics";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSettings } from "@/lib/content/settings";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [{ analytics }, locale] = await Promise.all([getSettings(), getLocale()]);
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      {children}
      <SiteFooter />
      <Link href="/assistant" className="fixed bottom-4 right-4 z-30 rounded-full bg-sky-800 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-sky-900">
        {makeT(locale)("Trip planner")}
      </Link>
      {analytics.ga4 ? <Analytics id={analytics.ga4} locale={locale} /> : null}
    </div>
  );
}
