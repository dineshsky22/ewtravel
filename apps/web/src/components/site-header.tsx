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
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow">
        {t("Skip to content")}
      </a>
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center gap-2 px-3 sm:gap-4 sm:px-6 lg:gap-8">
        <Logo />
        <nav aria-label="Main" className="hidden flex-1 lg:block">
          <ul className="flex gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="relative px-3 py-2 text-sm font-medium text-slate-700 transition-colors after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-orange-400 after:transition-transform hover:text-sky-900 hover:after:scale-x-100">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1.5 text-sm sm:gap-2">
          <Link href="/sos" className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-2 sm:px-3.5 font-bold text-white shadow-sm shadow-red-900/20 hover:bg-red-700">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-white motion-safe:animate-pulse" />SOS<span className="sr-only"> {t("emergency numbers")}</span>
          </Link>
          <LanguageSwitch locale={locale} label={t("Language")} />
          <div className="hidden items-center gap-1 lg:flex">
            {account.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={l.href === "/signup"
                  ? "ml-1 rounded-full bg-sky-900 px-5 py-2.5 font-semibold text-white shadow-md shadow-sky-950/20 transition hover:bg-sky-800"
                  : "rounded-full px-3 py-2 font-medium text-slate-700 hover:text-sky-900"}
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

/** The EW Travel name with a compass mark. Also used in the footer, on a dark background. */
export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-2.5">
      <svg aria-hidden="true" viewBox="0 0 40 40" className="h-9 w-9 sm:h-10 sm:w-10">
        <circle cx="20" cy="20" r="19" className={dark ? "fill-white/10" : "fill-sky-900"} />
        <circle cx="20" cy="20" r="14.5" fill="none" strokeWidth="1" className="stroke-orange-300/70" />
        <path d="M20 7l3.2 13L20 33l-3.2-13z" className="fill-orange-300" />
        <path d="M7 20l13-3.2L33 20l-13 3.2z" className="fill-white/90" />
        <circle cx="20" cy="20" r="2" className="fill-sky-900" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`font-display text-xl font-bold tracking-tight ${dark ? "text-white" : "text-sky-950"}`}>EW <span className="text-orange-500">Travel</span></span>
        <span className={`mt-1 hidden text-[0.6rem] font-semibold uppercase tracking-[0.28em] sm:block ${dark ? "text-slate-400" : "text-slate-500"}`}>East West Travel</span>
      </span>
    </Link>
  );
}

function LanguageSwitch({ locale, label }: { locale: Locale; label: string }) {
  return (
    <form action={setLocale} role="group" aria-label={label} className="flex rounded-full border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
      {([["en", "EN", "English"], ["ms", "BM", "Bahasa Malaysia"]] as const).map(([value, short, name]) => (
        <button
          key={value}
          name="locale"
          value={value}
          lang={value}
          aria-pressed={locale === value}
          aria-label={name}
          className="rounded-full px-2.5 py-1.5 text-slate-600 hover:text-slate-900 aria-pressed:bg-sky-900 aria-pressed:text-white"
        >
          {short}
        </button>
      ))}
    </form>
  );
}

export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main id="main" className="relative flex-1 bg-slate-50 px-4 py-12 sm:py-20">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-64 bg-[radial-gradient(ellipse_at_top,var(--color-orange-100),transparent_70%)]" />
      <div className="relative mx-auto w-full max-w-md rounded-3xl bg-white p-8 shadow-xl shadow-slate-900/5 ring-1 ring-slate-200 sm:p-10">
        <h1 className="mb-6 text-3xl font-semibold text-sky-950">{title}</h1>
        {children}
      </div>
    </main>
  );
}
