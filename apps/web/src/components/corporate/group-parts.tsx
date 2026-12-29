// One group trip shown as lists: passengers, rooms, transfers and the itinerary. Staff and the organisation see the same.
import { dateMY } from "@/lib/bookings/labels";
import { roomingList, type GroupDetail } from "@/lib/corporate/groups";

const day = (d: string) => dateMY(new Date(`${d}T00:00:00+08:00`));
const box = "rounded-lg border border-slate-200 bg-white text-sm";

export function GroupView({ g }: { g: GroupDetail }) {
  const { rooms, unassigned } = roomingList(g);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="lg:col-span-2">
        <p className="text-sm text-slate-600">
          {g.destination}, {day(g.startsOn)} to {day(g.endsOn)}{g.organisation ? ` · ${g.organisation}` : ""}{g.leaderName ? ` · Leader: ${g.leaderName}${g.leaderPhone ? `, ${g.leaderPhone}` : ""}` : ""}{g.bookingReference ? ` · Booking ${g.bookingReference}` : ""}
        </p>
      </section>
      <section className="lg:col-span-2">
        <h2 className="mb-2 text-lg font-semibold">Passengers <span className="text-slate-500">({g.members.length})</span></h2>
        <div className={`overflow-x-auto ${box}`}>
          <table data-passengers className="w-full text-left">
            <thead className="bg-slate-100 text-slate-600"><tr>{["#", "Name", "Role", "Phone", "Room", "Notes"].map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
            <tbody>
              {g.members.map((m, i) => (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="px-3 py-1.5 tabular-nums text-slate-500">{i + 1}</td>
                  <td className="px-3 py-1.5">{m.fullName}</td>
                  <td className="px-3 py-1.5">{m.role ?? ""}</td>
                  <td className="px-3 py-1.5">{m.phone ?? ""}</td>
                  <td className="px-3 py-1.5">{m.room ?? <span className="text-amber-700">none</span>}</td>
                  <td className="px-3 py-1.5">{m.notes ?? ""}</td>
                </tr>
              ))}
              {g.members.length === 0 ? <tr><td colSpan={6} className="px-3 py-4 text-center text-slate-500">No passengers yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold">Room allocation</h2>
        <ul data-rooms className={`divide-y divide-slate-100 ${box}`}>
          {rooms.map((r) => <li key={r.room} className="px-4 py-2"><strong>Room {r.room}</strong>{r.roomType ? <span className="text-slate-500"> ({r.roomType})</span> : null}: {r.names.join(", ")}</li>)}
          {unassigned.length ? <li className="px-4 py-2 text-amber-800">No room yet: {unassigned.join(", ")}</li> : null}
          {!rooms.length && !unassigned.length ? <li className="px-4 py-3 text-slate-500">None yet.</li> : null}
        </ul>
      </section>
      <section>
        <h2 className="mb-2 text-lg font-semibold">Transfers</h2>
        <ul className={`divide-y divide-slate-100 ${box}`}>
          {g.transfers.map((t, i) => <li key={i} className="px-4 py-2"><strong>{day(t.date)}{t.time ? ` ${t.time}` : ""}</strong>: {t.from} to {t.to}{t.vehicle ? `, ${t.vehicle}` : ""}{t.note ? <span className="block text-slate-500">{t.note}</span> : null}</li>)}
          {g.transfers.length === 0 ? <li className="px-4 py-3 text-slate-500">None yet.</li> : null}
        </ul>
      </section>
      <section className="lg:col-span-2">
        <h2 className="mb-2 text-lg font-semibold">Itinerary</h2>
        <ol className={`divide-y divide-slate-100 ${box}`}>
          {g.itinerary.map((d, i) => <li key={i} className="px-4 py-2"><strong>{day(d.date)}: {d.title}</strong>{d.details ? <span className="block text-slate-600">{d.details}</span> : null}</li>)}
          {g.itinerary.length === 0 ? <li className="px-4 py-3 text-slate-500">None yet.</li> : null}
        </ol>
      </section>
    </div>
  );
}
