"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type NavLink = { href: string; label: string };

export function MobileMenu({ links, account, openLabel, closeLabel }: { links: NavLink[]; account: NavLink[]; openLabel: string; closeLabel: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const button = useRef<HTMLButtonElement>(null);

  // Close after moving to another page.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-10 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100"
      >
        <span className="sr-only">{open ? closeLabel : openLabel}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      <nav id="mobile-menu" aria-label="Main" hidden={!open} className="absolute inset-x-0 top-16 border-b border-slate-200 bg-white shadow-lg">
        <ul className="mx-auto flex max-w-6xl flex-col px-4 py-2">
          {links.map((l) => (
            <li key={l.href}><Link href={l.href} className="block rounded-md px-3 py-3 font-medium text-slate-800 hover:bg-slate-100">{l.label}</Link></li>
          ))}
          <li className="my-2 border-t border-slate-200" aria-hidden="true" />
          {account.map((l) => (
            <li key={l.href}><Link href={l.href} className="block rounded-md px-3 py-3 font-medium text-sky-800 hover:bg-slate-100">{l.label}</Link></li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
