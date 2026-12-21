"use client";
// Google Analytics, loaded only after the visitor allows it.
import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useState } from "react";
import { makeT, type Locale } from "@/lib/i18n";

const KEY = "ewt_analytics";
// These addresses carry a one-time token, which must never reach an outside service.
const PRIVATE = ["/reset-password", "/verify-email"];

export function Analytics({ id, locale }: { id: string; locale: Locale }) {
  const t = makeT(locale);
  const pathname = usePathname();
  const [choice, setChoice] = useState<string | null>("unknown");
  useEffect(() => {
    try {
      setChoice(localStorage.getItem(KEY));
    } catch {
      setChoice("no"); // Storage is blocked, so the choice could not be remembered.
    }
  }, []);

  if (PRIVATE.some((p) => pathname.startsWith(p))) return null;
  if (choice === "yes") {
    return (
      <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
        <Script id="ga4" strategy="afterInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');`}
        </Script>
      </>
    );
  }
  if (choice !== null) return null;
  const choose = (value: string) => {
    localStorage.setItem(KEY, value);
    setChoice(value);
  };
  return (
    <div role="region" aria-label="Cookies" className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-2xl flex-col gap-3 rounded-xl bg-white p-4 text-sm shadow-xl ring-1 ring-slate-300 sm:flex-row sm:items-center">
      <p className="flex-1">{t("We use analytics cookies to see how the site is used. Allow them?")}</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => choose("no")} className="rounded-md border border-slate-300 px-3 py-2 font-medium hover:bg-slate-50">{t("No thanks")}</button>
        <button type="button" onClick={() => choose("yes")} className="rounded-md bg-sky-800 px-3 py-2 font-medium text-white hover:bg-sky-900">{t("Allow")}</button>
      </div>
    </div>
  );
}
