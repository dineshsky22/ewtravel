import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EW Travel",
  description: "EW Travel test website",
  // Remove at release: keeps the test site out of search engines.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
