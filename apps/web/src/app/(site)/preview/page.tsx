import type { Metadata } from "next";
import Link from "next/link";
import { Homepage } from "@/components/home/homepage";
import { fromInputMY, toInputMY } from "@/lib/content/dates";
import { requireStaff } from "@/lib/auth/current";
import { text } from "@/lib/validate";

export const metadata: Metadata = { title: "Homepage preview | EW Travel", robots: { index: false } };

/** The homepage with drafts, as it would look at a chosen moment. Staff only. */
export default async function PreviewPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("content.manage");
  const at = fromInputMY(text((await searchParams).at)) ?? new Date();
  return (
    <>
      <form className="flex flex-wrap items-center gap-3 bg-amber-100 px-4 py-3 text-sm text-amber-950">
        <strong>Preview: drafts are shown.</strong>
        <label className="flex items-center gap-2">
          Show the page as at
          <input type="datetime-local" name="at" defaultValue={toInputMY(at)} className="rounded border border-amber-400 bg-white px-2 py-1" />
        </label>
        <button className="rounded border border-amber-500 bg-white px-3 py-1 font-medium">Show</button>
        <Link href="/admin/content" className="ml-auto underline">Back to content</Link>
      </form>
      <Homepage preview at={at} />
    </>
  );
}
