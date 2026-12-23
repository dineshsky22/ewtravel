// Who fits in a room and what a whole stay costs. Used in the browser and on the server, so the price a guest
// sees on the results, the room page and the summary is worked out the same way everywhere.
import type { RoomRequest } from "@/lib/search";
import type { HotelResult, RoomOption, TaxRules } from "./types";

/** Children under this age sleep in a cot and do not count towards a room's limits. */
export const COT_AGE = 2;
/** Children this age and older pay a child supplement; younger ones stay free in existing beds. */
const CHILD_CHARGE_AGE = 6;
const EXTRA_ADULT = 0.25;
const CHILD = 0.1;
const BREAKFAST_PER_PERSON = 3500;

/** Why a room does not fit this group, or null when it does. */
export function fitProblem(room: Pick<RoomOption, "maxAdults" | "maxChildren" | "maxOccupancy">, request: RoomRequest): string | null {
  const children = request.ages.filter((a) => a >= COT_AGE).length;
  if (request.adults > room.maxAdults) return `Fits up to ${room.maxAdults} adult${room.maxAdults === 1 ? "" : "s"}`;
  if (children > room.maxChildren) return room.maxChildren ? `Fits up to ${room.maxChildren} child${room.maxChildren === 1 ? "" : "ren"} aged ${COT_AGE}+` : `No room for children aged ${COT_AGE}+`;
  if (request.adults + children > room.maxOccupancy) return `Fits up to ${room.maxOccupancy} guests`;
  return null;
}

export type RoomPrice = {
  nights: number;
  /** Room price of each night for this group, before taxes. */
  perNight: number[];
  /** Room price for the whole stay, before taxes. */
  room: number;
  taxes: { name: string; amount: number }[];
  /** What is paid now: room plus taxes. */
  total: number;
  /** Charged by the hotel at check-in, not included in `total`. */
  atHotel: { name: string; amount: number; note: string } | null;
};

/** The price of one room for one group: extra adults and older children add a supplement, breakfast is per guest. */
export function priceRoom(option: RoomOption, request: RoomRequest, taxes: TaxRules): RoomPrice {
  const paying = request.ages.filter((a) => a >= CHILD_CHARGE_AGE).length;
  const breakfastGuests = request.adults + request.ages.filter((a) => a >= COT_AGE).length;
  const factor = 1 + Math.max(0, request.adults - 2) * EXTRA_ADULT + paying * CHILD;
  const perNight = option.nightly.map((night) => Math.round(night * factor) + (option.board === "breakfast" ? breakfastGuests * BREAKFAST_PER_PERSON : 0));
  const room = perNight.reduce((sum, n) => sum + n, 0);
  const lines = taxes.lines.map((l) => ({ name: `${l.name} (${l.percent}%)`, amount: Math.round((room * l.percent) / 100) }));
  const nights = option.nightly.length;
  return {
    nights,
    perNight,
    room,
    taxes: lines,
    total: room + lines.reduce((s, l) => s + l.amount, 0),
    atHotel: taxes.atHotel ? { name: taxes.atHotel.name, amount: taxes.atHotel.perRoomNight * nights, note: taxes.atHotel.note } : null,
  };
}

export type StayChoice = { request: RoomRequest; option: RoomOption; price: RoomPrice };

/** The cheapest room that fits each group, or null when some group fits in no room. Respects how many rooms are left. */
export function cheapestStay(result: HotelResult, requests: RoomRequest[]): StayChoice[] | null {
  const used = new Map<string, number>();
  const choices: StayChoice[] = [];
  for (const request of requests) {
    const best = result.rooms
      .filter((o) => !fitProblem(o, request) && (used.get(o.code) ?? 0) < o.left)
      .map((option) => ({ request, option, price: priceRoom(option, request, result.hotel.taxes) }))
      .sort((a, b) => a.price.total - b.price.total)[0];
    if (!best) return null;
    used.set(best.option.code, (used.get(best.option.code) ?? 0) + 1);
    choices.push(best);
  }
  return choices;
}

export function stayTotal(choices: StayChoice[]): { total: number; atHotel: number } {
  return {
    total: choices.reduce((s, c) => s + c.price.total, 0),
    atHotel: choices.reduce((s, c) => s + (c.price.atHotel?.amount ?? 0), 0),
  };
}
