import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current";
import { SEARCH_TABS } from "@/lib/search";
import { MobileMenu } from "./mobile-menu";

export const NAV_LINKS = SEARCH_TABS.map((t) => ({ href: `/${t.key}`, label: t.label }));

export async function SiteHeader() {
  const user = await getCurrentUser();
  const account = user
    ? [
        ...(user.kind === "staff" ? [{ href: "/admin", label: "Staff admin" }] : []),
        { href: "/account", label: "My account" },
      ]
    : [{ href: "/login", label: "Log in" }, { href: "/signup", label: "Sign up" }];
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:shadow">
        Skip to content
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
        <Link href="/" className="text-xl font-bold tracking-tight text-sky-900">
          EW <span className="text-orange-600">Travel</span>
        </Link>
        <nav aria-label="Main" className="hidden flex-1 lg:block">
          <ul className="flex gap-1">
            {NAV_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="hidden items-center gap-2 text-sm lg:flex">
          {account.map((l) =>
            l.href === "/signup" ? (
              <Link key={l.href} href={l.href} className="rounded-md bg-sky-800 px-3 py-2 font-medium text-white hover:bg-sky-900">{l.label}</Link>
            ) : (
              <Link key={l.href} href={l.href} className="rounded-md px-3 py-2 font-medium text-slate-700 hover:bg-slate-100">{l.label}</Link>
            ),
          )}
        </div>
        <MobileMenu links={NAV_LINKS} account={account} />
      </div>
    </header>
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
