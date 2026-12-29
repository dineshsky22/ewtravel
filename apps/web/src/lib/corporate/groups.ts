// Group and delegation trips: the passenger list with room allocation, transfers and the day-by-day itinerary.
// Staff edit the lists as plain lines, so a list copied from a spreadsheet can be pasted in.
import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { bookings, groupMembers, organisations, travelGroups } from "@/db/schema";
import { audit } from "@/lib/audit";
import { dateMY } from "@/lib/bookings/labels";
import { newGroupReference } from "@/lib/bookings/reference";
import { createPdf, GREY } from "@/lib/pdf";
import { isUuid, text, type FieldErrors } from "@/lib/validate";
import type { ItineraryDay, Transfer } from "./labels";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export type Member = { fullName: string; role: string | null; phone: string | null; email: string | null; room: string | null; roomType: string | null; notes: string | null };

/** Splits on | or tab, so rows pasted from a spreadsheet work. */
const cells = (line: string) => line.split(/\t|\|/).map((c) => c.trim());
const rows = (value: string) => value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

export const MEMBERS_HINT = "One person per line: name | role | phone | email | room | room type | notes. Only the name is needed. People with the same room share it.";
export const TRANSFERS_HINT = "One per line: date | time | from | to | vehicle | note, for example 2027-03-02 | 09:30 | KLIA | Hotel | 44-seat coach | Meet at gate 3.";
export const ITINERARY_HINT = "One day per line: date | title | details.";

export function membersToText(list: Member[]) {
  return list.map((m) => [m.fullName, m.role, m.phone, m.email, m.room, m.roomType, m.notes].map((v) => v ?? "").join(" | ").replace(/( \| )+$/, "")).join("\n");
}
export const transfersToText = (list: Transfer[]) => list.map((t) => [t.date, t.time, t.from, t.to, t.vehicle, t.note].join(" | ").replace(/( \| )+$/, "")).join("\n");
export const itineraryToText = (list: ItineraryDay[]) => list.map((d) => [d.date, d.title, d.details].join(" | ").replace(/( \| )+$/, "")).join("\n");

export type GroupInput = {
  name: string; organisationId: string | null; bookingId: string | null; destination: string; startsOn: string; endsOn: string;
  leaderName: string | null; leaderPhone: string | null; notes: string | null; members: Member[]; transfers: Transfer[]; itinerary: ItineraryDay[];
};

export async function readGroupForm(form: FormData) {
  const errors: FieldErrors = {};
  const name = text(form.get("name")).replace(/\s+/g, " ");
  if (name.length < 3 || name.length > 200) errors.name = "Name the group, for example \"Ministry delegation to Tokyo\".";
  const organisationText = text(form.get("organisationId"));
  const organisationId = isUuid(organisationText) ? organisationText : null;
  const bookingText = text(form.get("bookingReference")).toUpperCase();
  let bookingId: string | null = null;
  if (bookingText) {
    const [b] = await getDb().select({ id: bookings.id }).from(bookings).where(eq(bookings.reference, bookingText));
    if (b) bookingId = b.id;
    else errors.bookingReference = "No booking has this reference.";
  }
  const destination = text(form.get("destination")).replace(/\s+/g, " ");
  if (destination.length < 2 || destination.length > 200) errors.destination = "Enter where the group is going.";
  const startsOn = text(form.get("startsOn"));
  const endsOn = text(form.get("endsOn"));
  if (!DATE_RE.test(startsOn) || Number.isNaN(Date.parse(startsOn))) errors.startsOn = "Choose the first day.";
  if (!DATE_RE.test(endsOn) || Number.isNaN(Date.parse(endsOn))) errors.endsOn = "Choose the last day.";
  else if (!errors.startsOn && endsOn < startsOn) errors.endsOn = "The last day must be on or after the first day.";
  const leaderName = text(form.get("leaderName")).slice(0, 120) || null;
  const leaderPhone = text(form.get("leaderPhone")).slice(0, 30) || null;
  const notes = text(form.get("notes")).slice(0, 4000) || null;

  const membersText = text(form.get("members"));
  const members: Member[] = rows(membersText).slice(0, 2000).map((line) => {
    const [fullName = "", role, phone, email, room, roomType, ...rest] = cells(line);
    const or = (v?: string) => (v ? v.slice(0, 200) : null);
    return { fullName: fullName.slice(0, 120), role: or(role), phone: or(phone), email: or(email), room: or(room), roomType: or(roomType), notes: or(rest.join(" | ")) };
  });
  const noName = members.findIndex((m) => m.fullName.length < 2);
  if (noName >= 0) errors.members = `Line ${noName + 1} has no name.`;

  const transfersText = text(form.get("transfers"));
  const transfers: Transfer[] = rows(transfersText).slice(0, 200).map((line) => {
    const [date = "", time = "", from = "", to = "", vehicle = "", ...note] = cells(line);
    return { date, time, from, to, vehicle, note: note.join(" | ") };
  });
  const badTransfer = transfers.findIndex((t) => !DATE_RE.test(t.date) || !t.from || !t.to);
  if (badTransfer >= 0) errors.transfers = `Line ${badTransfer + 1} needs at least a date (YYYY-MM-DD), from and to.`;

  const itineraryText = text(form.get("itinerary"));
  const itinerary: ItineraryDay[] = rows(itineraryText).slice(0, 120).map((line) => {
    const [date = "", title = "", ...details] = cells(line);
    return { date, title, details: details.join(" | ") };
  });
  const badDay = itinerary.findIndex((d) => !DATE_RE.test(d.date) || !d.title);
  if (badDay >= 0) errors.itinerary = `Line ${badDay + 1} needs a date (YYYY-MM-DD) and a title.`;

  const values = { name, organisationId: organisationText, bookingReference: bookingText, destination, startsOn, endsOn, leaderName: leaderName ?? "", leaderPhone: leaderPhone ?? "", notes: notes ?? "", members: membersText, transfers: transfersText, itinerary: itineraryText };
  return { errors, values, input: { name, organisationId, bookingId, destination, startsOn, endsOn, leaderName, leaderPhone, notes, members, transfers, itinerary } satisfies GroupInput };
}

/** Creates or replaces a group. The passenger list is replaced as a whole, in one transaction. */
export async function saveGroup(reference: string | null, input: GroupInput, actorId: string, ip: string | null): Promise<{ ok: true; reference: string } | { ok: false; error: string }> {
  const db = getDb();
  const { members, ...group } = input;
  if (!reference) {
    for (let i = 0; i < 5; i++) {
      const saved = await db.transaction(async (tx) => {
        const [row] = await tx.insert(travelGroups).values({ ...group, reference: newGroupReference(), createdById: actorId })
          .onConflictDoNothing().returning({ id: travelGroups.id, reference: travelGroups.reference });
        if (!row) return undefined;
        if (members.length) await tx.insert(groupMembers).values(members.map((m, position) => ({ ...m, groupId: row.id, position })));
        return row;
      });
      if (saved) {
        await audit({ actorId, action: "group.create", entityType: "travel_group", entityId: saved.id, after: { reference: saved.reference, name: input.name, members: members.length }, ip });
        return { ok: true, reference: saved.reference };
      }
    }
    throw new Error("Could not create a unique reference.");
  }
  const [before] = await db.select({ id: travelGroups.id }).from(travelGroups).where(eq(travelGroups.reference, reference));
  if (!before) return { ok: false, error: "This group no longer exists." };
  await db.transaction(async (tx) => {
    await tx.update(travelGroups).set(group).where(eq(travelGroups.id, before.id));
    await tx.delete(groupMembers).where(eq(groupMembers.groupId, before.id));
    if (members.length) await tx.insert(groupMembers).values(members.map((m, position) => ({ ...m, groupId: before.id, position })));
  });
  await audit({ actorId, action: "group.update", entityType: "travel_group", entityId: before.id, after: { reference, name: input.name, members: members.length, transfers: input.transfers.length, days: input.itinerary.length }, ip });
  return { ok: true, reference };
}

export async function listGroups(organisationId?: string) {
  const db = getDb();
  const groups = await db.select({ group: travelGroups, organisation: organisations.name }).from(travelGroups)
    .leftJoin(organisations, eq(organisations.id, travelGroups.organisationId))
    .where(organisationId ? eq(travelGroups.organisationId, organisationId) : undefined)
    .orderBy(desc(travelGroups.startsOn)).limit(200);
  const counts = await db.select({ groupId: groupMembers.groupId }).from(groupMembers);
  return groups.map((g) => ({ ...g, members: counts.filter((c) => c.groupId === g.group.id).length }));
}

export async function getGroup(reference: string) {
  const db = getDb();
  const [row] = await db.select({ group: travelGroups, organisation: organisations.name, bookingReference: bookings.reference }).from(travelGroups)
    .leftJoin(organisations, eq(organisations.id, travelGroups.organisationId)).leftJoin(bookings, eq(bookings.id, travelGroups.bookingId))
    .where(eq(travelGroups.reference, reference));
  if (!row) return null;
  const members = await db.select().from(groupMembers).where(eq(groupMembers.groupId, row.group.id)).orderBy(asc(groupMembers.position));
  return {
    ...row.group, organisation: row.organisation, bookingReference: row.bookingReference, members,
    transfers: row.group.transfers as Transfer[], itinerary: row.group.itinerary as ItineraryDay[],
  };
}

export type GroupDetail = NonNullable<Awaited<ReturnType<typeof getGroup>>>;

/** Rooms in the order they first appear, with who sleeps in each. People without a room are listed apart. */
export function roomingList(g: GroupDetail) {
  const rooms = new Map<string, { roomType: string | null; names: string[] }>();
  const unassigned: string[] = [];
  for (const m of g.members) {
    if (!m.room) { unassigned.push(m.fullName); continue; }
    const r = rooms.get(m.room) ?? { roomType: m.roomType, names: [] };
    r.names.push(m.fullName);
    r.roomType ??= m.roomType;
    rooms.set(m.room, r);
  }
  return { rooms: [...rooms.entries()].map(([room, r]) => ({ room, ...r })), unassigned };
}

const day = (d: string) => dateMY(new Date(`${d}T00:00:00+08:00`));

/** One PDF for the group leader and the ground team: passengers, rooms, transfers and the plan. */
export async function groupPdf(g: GroupDetail) {
  const doc = await createPdf(`Group ${g.reference}`);
  doc.write("EAST WEST TRAVEL SDN. BHD.", { size: 9, color: GREY });
  doc.write(g.name, { size: 18, font: doc.bold });
  doc.write(`${g.reference} | ${g.destination} | ${day(g.startsOn)} to ${day(g.endsOn)}`, { color: GREY });
  doc.gap(6);
  if (g.organisation) doc.row("Organisation", g.organisation);
  if (g.leaderName) doc.row("Group leader", `${g.leaderName}${g.leaderPhone ? `, ${g.leaderPhone}` : ""}`);
  if (g.bookingReference) doc.row("Booking", g.bookingReference);
  doc.row("Passengers", String(g.members.length));
  doc.heading("Passenger list");
  g.members.forEach((m, i) => doc.row(`${i + 1}. ${m.fullName}`, [m.role, m.phone, m.room ? `Room ${m.room}` : null, m.notes].filter(Boolean).join(", ") || "-"));
  const { rooms, unassigned } = roomingList(g);
  if (rooms.length || unassigned.length) {
    doc.heading("Room allocation");
    for (const r of rooms) doc.row(`Room ${r.room}${r.roomType ? ` (${r.roomType})` : ""}`, r.names.join(", "));
    if (unassigned.length) doc.row("No room yet", unassigned.join(", "));
  }
  if (g.transfers.length) {
    doc.heading("Transfers");
    for (const t of g.transfers) doc.row(`${day(t.date)}${t.time ? ` ${t.time}` : ""}`, `${t.from} to ${t.to}${t.vehicle ? `, ${t.vehicle}` : ""}${t.note ? `. ${t.note}` : ""}`);
  }
  if (g.itinerary.length) {
    doc.heading("Itinerary");
    for (const d of g.itinerary) doc.row(day(d.date), `${d.title}${d.details ? `: ${d.details}` : ""}`);
  }
  if (g.notes) {
    doc.heading("Notes");
    for (const p of g.notes.split(/\n+/)) doc.write(p);
  }
  return doc.save();
}

/** The passenger list for a spreadsheet. */
export function groupCsv(g: GroupDetail) {
  const q = (v: string | null) => `"${(v ?? "").replace(/"/g, '""')}"`.replace(/^"([=+\-@])/, "\"'$1");
  const head = ["No", "Name", "Role", "Phone", "Email", "Room", "Room type", "Notes"];
  return [head.join(","), ...g.members.map((m, i) => [String(i + 1), m.fullName, m.role, m.phone, m.email, m.room, m.roomType, m.notes].map(q).join(","))].join("\r\n");
}

