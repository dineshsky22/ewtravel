import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { requireStaff } from "@/lib/auth/current";
import { quotationSource } from "@/lib/corporate/quotations";
import { addDays, todayMY } from "@/lib/search";
import { createQuotationAction } from "../actions";
import { versionFields } from "../fields";

export default async function NewQuotationPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff("corporate.manage");
  const sp = await searchParams;
  const kind = typeof sp.enquiry === "string" ? "enquiry" : "request";
  const reference = String((kind === "enquiry" ? sp.enquiry : sp.request) ?? "");
  const source = reference ? await quotationSource(kind, reference) : null;
  if (!source) notFound();
  const back = kind === "enquiry" ? `/admin/enquiries/${reference}` : `/admin/travel-requests/${reference}`;
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <Link href={back} className="text-sm text-sky-800 underline">Back to {reference}</Link>
        <h1 className="mt-2 text-2xl font-semibold">New quotation</h1>
        <p className="mt-1 text-sm text-slate-600">For {source.label}. It is saved as a draft; send it from the next page.</p>
      </div>
      {source.open ? (
        <ActionForm action={createQuotationAction} submit="Save draft" fields={[
          { name: "sourceKind", label: "", kind: "hidden", value: kind },
          { name: "sourceReference", label: "", kind: "hidden", value: reference },
          ...versionFields({ title: source.suggestedTitle, lines: "", validUntil: addDays(todayMY(), 14), notes: "Prices are per person unless stated. Subject to availability when booked." }),
        ]} />
      ) : <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">This request is not ready for a quotation.</p>}
    </div>
  );
}
