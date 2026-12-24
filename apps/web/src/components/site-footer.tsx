import Link from "next/link";
import { SOCIAL } from "@/lib/content/definitions";
import { getSettings, textReader } from "@/lib/content/settings";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { SEARCH_TABS } from "@/lib/search";
import { Logo } from "./site-header";

export async function SiteFooter() {
  const [locale, settings] = await Promise.all([getLocale(), getSettings()]);
  const t = makeT(locale);
  const text = textReader(settings, locale);
  const social = Object.entries(SOCIAL).filter(([key]) => settings.social[key]);
  const link = "transition-colors hover:text-orange-300";
  return (
    <footer className="relative mt-auto overflow-hidden bg-sky-950 text-slate-300">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-orange-400/60 to-transparent" />
      <div aria-hidden="true" className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-sky-800/30 blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Logo dark />
          <p className="mt-2 max-w-sm text-sm leading-relaxed">{text("footerText")}</p>
          <p className="max-w-sm text-sm leading-relaxed text-slate-400">{text("footerPayments")}</p>
          {social.length ? (
            <nav aria-label={t("Follow us")}>
              <ul className="flex flex-wrap gap-2 text-sm">
                {social.map(([key, name]) => (
                  <li key={key}><a href={settings.social[key]} target="_blank" rel="noopener noreferrer" className="inline-block rounded-full border border-white/15 px-3 py-1.5 transition-colors hover:border-orange-300 hover:text-orange-300">{name}</a></li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
        <nav aria-label={t("Book")}>
          <h2 className="mb-4 font-sans text-xs font-semibold uppercase tracking-[0.2em] text-orange-300">{t("Book")}</h2>
          <ul className="flex flex-col gap-2.5 text-sm">
            {SEARCH_TABS.map((tab) => <li key={tab.key}><Link href={`/${tab.key}`} className={link}>{t(tab.label)}</Link></li>)}
            <li><Link href="/corporate" className={link}>{t("Corporate travel")}</Link></li>
          </ul>
        </nav>
        <nav aria-label={t("Your account")}>
          <h2 className="mb-4 font-sans text-xs font-semibold uppercase tracking-[0.2em] text-orange-300">{t("Your account")}</h2>
          <ul className="flex flex-col gap-2.5 text-sm">
            <li><Link href="/account/bookings" className={link}>{t("My bookings")}</Link></li>
            <li><Link href="/login" className={link}>{t("Log in")}</Link></li>
            <li><Link href="/signup" className={link}>{t("Create an account")}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="relative border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-slate-400 sm:px-6">© {new Date().getFullYear()} East West Travel Sdn. Bhd. {t("All rights reserved.")}</p>
      </div>
    </footer>
  );
}
