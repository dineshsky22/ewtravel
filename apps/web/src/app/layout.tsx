import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { getLocale } from "@/lib/locale";
import { siteUrl } from "@/lib/mailer";
import "./globals.css";

const heading = Playfair_Display({ subsets: ["latin"], variable: "--font-heading", display: "swap" });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export function generateMetadata(): Metadata {
  const open = process.env.ALLOW_INDEXING === "true";
  return {
    metadataBase: new URL(siteUrl()),
    title: "EW Travel",
    description: "Flights, hotels, holiday packages, activities and transport.",
    // The test site stays out of search engines until ALLOW_INDEXING is set at release.
    ...(open ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={await getLocale()} className={`${heading.variable} ${body.variable}`}>
      <body className="bg-white font-sans text-slate-900 antialiased">{children}</body>
    </html>
  );
}
