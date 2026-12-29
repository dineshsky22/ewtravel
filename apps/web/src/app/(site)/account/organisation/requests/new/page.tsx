import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { sendTravelRequest } from "@/app/actions/organisation";
import { ActionForm } from "@/components/action-form";
import { requireUser } from "@/lib/auth/current";
import { canRequest, membershipFor } from "@/lib/corporate/accounts";
import { TRAVEL_TYPES } from "@/lib/corporate/labels";

export const metadata: Metadata = { title: "New travel request | EW Travel" };

export default async function NewTravelRequest() {
  const user = await requireUser("/account/organisation/requests/new");
  const m = await membershipFor(user.id);
  if (!m || !canRequest(m)) redirect("/account/organisation");
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-12">
      <div>
        <Link href="/account/organisation" className="text-sm text-sky-800 underline">Back to {m.name}</Link>
        <h1 className="mt-2 text-2xl font-semibold">New travel request</h1>
        <p className="mt-1 text-slate-600">It goes through {m.name}&apos;s approval steps first. Once approved, EW Travel sends you a quotation.</p>
      </div>
      <ActionForm action={sendTravelRequest} submit="Send for approval" pendingText="Sending…" columns={2} fields={[
        { name: "submissionKey", label: "", kind: "hidden", value: crypto.randomUUID() },
        { name: "purpose", label: "Purpose of the trip", placeholder: "Trade mission, training, conference…", wide: true },
        { name: "travelType", label: "Kind of travel", kind: "select", options: TRAVEL_TYPES, value: "international" },
        { name: "destination", label: "Destination" },
        { name: "departOn", label: "Departure date", kind: "date" },
        { name: "returnOn", label: "Return date (optional)", kind: "date" },
        { name: "travellers", label: "Number of travellers", kind: "number", value: "1" },
        { name: "projectReference", label: "Project or budget code (optional)" },
        { name: "budget", label: "Budget in RM (optional)", placeholder: "25000.00" },
        { name: "details", label: "Details", kind: "textarea", rows: 5, hint: "Who is travelling, hotel and flight needs, meetings, anything special." },
      ]} />
    </main>
  );
}
