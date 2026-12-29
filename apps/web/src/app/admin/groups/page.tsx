import Link from "next/link";
import { requireStaff } from "@/lib/auth/current";
import { dateMY } from "@/lib/bookings/labels";
import { listGroups } from "@/lib/corporate/groups";

const day = (d: string) => dateMY(new Date(`${d}T00:00:00+08:00`));

export default async function GroupsPage() {
  await requireStaff("corporate.manage");
  const rows = await listGroups();
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Groups and delegations</h1>
        <Link href="/admin/groups/new" className="rounded-full bg-sky-900 px-5 py-2 text-sm font-semibold text-white">Add a group</Link>
      </div>
      <p className="-mt-4 text-sm text-slate-600">Passenger lists, room allocation, transfers and itineraries for group trips.</p>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-slate-600"><tr>{["Reference", "Group", "Organisation", "Destination", "Dates", "People"].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map(({ group: g, organisation, members }) => (
              <tr key={g.id} className="border-t border-slate-100">
                <td className="whitespace-nowrap px-4 py-2"><Link href={`/admin/groups/${g.reference}`} className="text-sky-800 underline">{g.reference}</Link></td>
                <td className="px-4 py-2">{g.name}</td>
                <td className="px-4 py-2">{organisation ?? "—"}</td>
                <td className="px-4 py-2">{g.destination}</td>
                <td className="whitespace-nowrap px-4 py-2">{day(g.startsOn)} to {day(g.endsOn)}</td>
                <td className="px-4 py-2 tabular-nums">{members}</td>
              </tr>
            ))}
            {rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No groups yet.</td></tr> : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
