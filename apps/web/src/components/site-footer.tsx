import Link from "next/link";
import { SOCIAL } from "@/lib/content/definitions";
import { getSettings, textReader } from "@/lib/content/settings";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { SEARCH_TABS } from "@/lib/search";

export async function SiteFooter() {
  const [locale, settings] = await Promise.all([getLocale(), getSettings()]);
  const t = makeT(locale);
  const text = textReader(settings, locale);
  const social = Object.entries(SOCIAL).filter(([key]) => settings.social[key]);
  const link = "hover:text-white hover:underline";
  return (
    <footer className="mt-auto bg-slate-900 text-slate-300">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div className="flex flex-col gap-3 lg:col-span-2">
          <p className="text-lg font-bold text-white">EW <span className="text-orange-500">Travel</span></p>
          <p className="max-w-sm text-sm">{text("footerText")}</p>
          <p className="max-w-sm text-sm">{text("footerPayments")}</p>
          {social.length ? (
            <nav aria-label={t("Follow us")}>
              <ul className="flex flex-wrap gap-4 text-sm">
                {social.map(([key, name]) => (
                  <li key={key}><a href={settings.social[key]} target="_blank" rel="noopener noreferrer" className={link}>{name}</a></li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
        <nav aria-label={t("Book")}>
          <h2 className="mb-3 text-sm font-semibold text-white">{t("Book")}</h2>
          <ul className="flex flex-col gap-2 text-sm">
            {SEARCH_TABS.map((tab) => <li key={tab.key}><Link href={`/${tab.key}`} className={link}>{t(tab.label)}</Link></li>)}
            <li><Link href="/corporate" className={link}>{t("Corporate travel")}</Link></li>
          </ul>
        </nav>
        <nav aria-label={t("Your account")}>
          <h2 className="mb-3 text-sm font-semibold text-white">{t("Your account")}</h2>
          <ul className="flex flex-col gap-2 text-sm">
            <li><Link href="/account/bookings" className={link}>{t("My bookings")}</Link></li>
            <li><Link href="/login" className={link}>{t("Log in")}</Link></li>
            <li><Link href="/signup" className={link}>{t("Create an account")}</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-slate-800">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-slate-400 sm:px-6">© {new Date().getFullYear()} East West Travel Sdn. Bhd. {t("All rights reserved.")}</p>
      </div>
    </footer>
  );
}
