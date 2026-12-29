// Parts shared by the staff admin and the organisation pages for one travel request.
import { dateMY, dateTimeMY } from "@/lib/bookings/labels";
import { requestStatusLabel, waitingStep, type TravelRequestDetail } from "@/lib/corporate/accounts";
import { ORGANISATION_ROLES, TRAVEL_TYPES, labelOf, type Step } from "@/lib/corporate/labels";
import { formatMoney } from "@/lib/money";

const day = (d: string | null) => (d ? dateMY(new Date(`${d}T00:00:00+08:00`)) : "—");

export function RequestSummary({ r }: { r: TravelRequestDetail }) {
  const steps = r.steps as Step[];
  const step = waitingStep(r);
  const rows: [string, React.ReactNode][] = [
    ["Status", <span key="s" data-status={r.status}>{requestStatusLabel(r.status)}{step ? `: step ${step.position}, ${step.name} (${labelOf(ORGANISATION_ROLES, step.role)})` : ""}</span>],
    ["Purpose", r.purpose],
    ["Travel", labelOf(TRAVEL_TYPES, r.travelType)],
    ["Destination", r.destination],
    ["Dates", `${day(r.departOn)} to ${day(r.returnOn)}`],
    ["Travellers", r.travellers],
    ["Project reference", r.projectReference ?? "—"],
    ["Budget", r.budget !== null ? formatMoney(r.budget) : "—"],
    ["Approval steps", steps.length ? steps.map((s) => `${s.position}. ${s.name}`).join(", ") : "None"],
  ];
  return (
    <>
      <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        {rows.map(([k, v]) => [<dt key={`${k}t`} className="text-slate-500">{k}</dt>, <dd key={`${k}d`}>{v}</dd>])}
      </dl>
      <section>
        <h2 className="text-lg font-semibold">Details</h2>
        <p className="mt-2 whitespace-pre-line rounded-lg border border-slate-200 bg-white p-4 text-sm">{r.details}</p>
      </section>
    </>
  );
}

export function Timeline({ events }: { events: { at: Date; text: string }[] }) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">History</h2>
      <ol data-timeline className="relative ml-2 border-l border-slate-200 text-sm">
        {events.map((e, i) => (
          <li key={i} className="mb-4 ml-4">
            <span className="absolute -left-1.5 mt-1.5 size-3 rounded-full border-2 border-white bg-sky-800" />
            <time className="block text-slate-500">{dateTimeMY(e.at)}</time>
            <p>{e.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
