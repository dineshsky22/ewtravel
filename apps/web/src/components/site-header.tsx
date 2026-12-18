import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/current";

/** A plain header for now. The full navigation comes with the homepage task. */
export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="border-b border-slate-200">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-xl font-semibold text-sky-900">EW Travel</Link>
        <nav className="flex items-center gap-4 text-sm">
          {user ? (
            <>
              {user.kind === "staff" ? <Link href="/admin" className="hover:underline">Staff admin</Link> : null}
              <Link href="/account" className="hover:underline">My account</Link>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:underline">Log in</Link>
              <Link href="/signup" className="rounded-md bg-sky-800 px-3 py-1.5 text-white hover:bg-sky-900">Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      {children}
    </main>
  );
}
