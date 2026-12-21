import { Analytics } from "@/components/analytics";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getSettings } from "@/lib/content/settings";
import { getLocale } from "@/lib/locale";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [{ analytics }, locale] = await Promise.all([getSettings(), getLocale()]);
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      {children}
      <SiteFooter />
      {analytics.ga4 ? <Analytics id={analytics.ga4} locale={locale} /> : null}
    </div>
  );
}
