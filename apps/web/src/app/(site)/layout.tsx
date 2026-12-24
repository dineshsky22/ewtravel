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
      <Link href="/assistant" className="fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-full bg-sky-950 p-2 text-sm 2xl:pr-5 font-semibold text-white shadow-2xl shadow-sky-950/30 ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:bg-sky-900">
        <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-300 text-sky-950">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor"><path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z" /></svg>
        </span>
        <span className="sr-only 2xl:not-sr-only">{makeT(locale)("Trip planner")}</span>
      </Link>
      {analytics.ga4 ? <Analytics id={analytics.ga4} locale={locale} /> : null}
    </div>
  );
}
