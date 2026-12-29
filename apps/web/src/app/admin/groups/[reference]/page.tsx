import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { GroupView } from "@/components/corporate/group-parts";
import { requireStaff } from "@/lib/auth/current";
import { organisationChoices } from "@/lib/corporate/accounts";
import { getGroup, ITINERARY_HINT, itineraryToText, MEMBERS_HINT, membersToText, TRANSFERS_HINT, transfersToText } from "@/lib/corporate/groups";
import { saveGroupAction } from "../actions";

/** /admin/groups/new adds a group; /admin/groups/<reference> shows and edits one. */
export default async function GroupPage({ params }: { params: Promise<{ reference: string }> }) {
  await requireStaff("corporate.manage");
  const { reference } = await params;
  const g = reference === "new" ? null : await getGroup(reference);
  if (!g && reference !== "new") notFound();
  const orgs = await organisationChoices();
  return (
    <div className="flex max-w-5xl flex-col gap-8">
      <div>
        <Link href="/admin/groups" className="text-sm text-sky-800 underline">Back to groups</Link>
        <h1 className="mt-2 text-2xl font-semibold">{g ? <><span data-reference>{g.reference}</span>: {g.name}</> : "New group"}</h1>
        {g ? (
          <p className="mt-2 flex gap-4 text-sm">
            <a href={`/admin/groups/${g.reference}/pdf`} className="text-sky-800 underline">Download group sheet (PDF)</a>
            <a href={`/admin/groups/${g.reference}/csv`} className="text-sky-800 underline">Passenger list (CSV)</a>
          </p>
        ) : null}
      </div>
      {g ? <GroupView g={g} /> : null}
      <section>
        <h2 className="mb-2 text-lg font-semibold">{g ? "Change the group" : "Group details"}</h2>
        <ActionForm action={saveGroupAction} submit={g ? "Save group" : "Add group"} columns={2} fields={[
          { name: "reference", label: "", kind: "hidden", value: g?.reference ?? "" },
          { name: "name", label: "Group name", value: g?.name ?? "" },
          { name: "destination", label: "Destination", value: g?.destination ?? "" },
          { name: "startsOn", label: "First day", kind: "date", value: g?.startsOn ?? "" },
          { name: "endsOn", label: "Last day", kind: "date", value: g?.endsOn ?? "" },
          { name: "organisationId", label: "Organisation (optional)", kind: "select", options: [["", "None"], ...orgs], value: g?.organisationId ?? "" },
          { name: "bookingReference", label: "Booking reference (optional)", value: g?.bookingReference ?? "", placeholder: "EW-…" },
          { name: "leaderName", label: "Group leader (optional)", value: g?.leaderName ?? "" },
          { name: "leaderPhone", label: "Leader's phone (optional)", value: g?.leaderPhone ?? "" },
          { name: "members", label: "Passengers and rooms", kind: "textarea", rows: 10, value: g ? membersToText(g.members) : "", hint: MEMBERS_HINT },
          { name: "transfers", label: "Transfers", kind: "textarea", rows: 5, value: g ? transfersToText(g.transfers) : "", hint: TRANSFERS_HINT },
          { name: "itinerary", label: "Itinerary", kind: "textarea", rows: 6, value: g ? itineraryToText(g.itinerary) : "", hint: ITINERARY_HINT },
          { name: "notes", label: "Notes", kind: "textarea", rows: 3, value: g?.notes ?? "" },
        ]} />
      </section>
    </div>
  );
}
