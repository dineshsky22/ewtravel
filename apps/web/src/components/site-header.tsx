import Link from "next/link";
import { setLocale } from "@/app/actions/locale";
import { getCurrentUser } from "@/lib/auth/current";
import { makeT, type Locale } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { SEARCH_TABS } from "@/lib/search";
import { MobileMenu } from "./mobile-menu";

export async function SiteHeader() {
  const [user, locale] = await Promise.all([getCurrentUser(), getLocale()]);
  const t = makeT(locale);
  const links = [...SEARCH_TABS.map((tab) => ({ href: `/${tab.key}`, label: t(tab.label) })), { href: "/corporate", label: t("Corporate") }];
  const account = user
    ? [
        ...(user.kind === "staff" ? [{ href: "/admin", label: t("Staff admin") }] : [{ href: "/account/bookings", label: t("My bookings") }]),
        { href: "/account", label: t("My account") },
      ]
    : [{ href: "/login", label: t("Log in") }, { href: "/signup", label: t("Sign up") }];
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow">
        {t("Skip to content")}
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6 lg:gap-6">
        <Link href="/" className="text-xl font-bold tracking-tight text-sky-900">
          EW <span className="text-orange-600">Travel</span>
        </Link>
        <nav aria-label="Main" className="hidden flex-1 lg:block">
          <ul className="flex gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <Link href="/sos" className="rounded-md bg-red-600 px-3 py-2 font-bold text-white hover:bg-red-700">SOS<span className="sr-only"> {t("emergency numbers")}</span></Link>
          <LanguageSwitch locale={locale} label={t("Language")} />
          <div className="hidden items-center gap-1 lg:flex">
            {account.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={l.href === "/signup"
                  ? "rounded-md bg-sky-800 px-3 py-2 font-medium text-white hover:bg-sky-900"
                  : "rounded-md px-3 py-2 font-medium text-slate-700 hover:bg-slate-100"}
              >
                {l.label}
              </Link>
            ))}
          </div>
          <MobileMenu links={links} account={account} openLabel={t("Open menu")} closeLabel={t("Close menu")} />
        </div>
      </div>
    </header>
  );
}

function LanguageSwitch({ locale, label }: { locale: Locale; label: string }) {
  return (
    <form action={setLocale} role="group" aria-label={label} className="flex rounded-md border border-slate-300 p-0.5 text-xs font-semibold">
      {([["en", "EN", "English"], ["ms", "BM", "Bahasa Malaysia"]] as const).map(([value, short, name]) => (
        <button
          key={value}
          name="locale"
          value={value}
          lang={value}
          aria-pressed={locale === value}
          aria-label={name}
          className="rounded px-2 py-1.5 text-slate-600 hover:text-slate-900 aria-pressed:bg-sky-800 aria-pressed:text-white"
        >
          {short}
        </button>
      ))}
    </form>
  );
}

export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main id="main" className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      {children}
    </main>
  );
}
