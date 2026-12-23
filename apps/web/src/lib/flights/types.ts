// The one shape every flight supplier answers in, so the pages do not care who the supplier is.
// Money is whole sen. Times are kept twice: the exact moment (UTC) and the airport's local time, as printed on a ticket.
import type { FlightLeg } from "@/lib/search";

export type Cabin = "economy" | "premium" | "business" | "first";
export type Passengers = { adults: number; children: number; infants: number };
export type FlightSearch = { legs: FlightLeg[]; passengers: Passengers; cabin: Cabin };

export type Segment = {
  carrier: string;
  carrierName: string;
  flightNumber: string;
  aircraft: string;
  from: string;
  to: string;
  /** The exact moment, ISO in UTC. */
  departAt: string;
  arriveAt: string;
  /** The airport's local time, "YYYY-MM-DDTHH:mm". */
  departLocal: string;
  arriveLocal: string;
  durationMin: number;
};

export type Slice = { from: string; to: string; segments: Segment[]; durationMin: number };

export type PassengerPrice = { type: "adult" | "child" | "infant"; count: number; base: number; taxes: number };

/** One fare of an offer, for example Economy Lite or Economy Flex. `total` is for every traveller together. */
export type Fare = {
  code: string;
  name: string;
  cabin: Cabin;
  cabinBagKg: number;
  /** 0 means no checked bag. */
  checkedBagKg: number;
  changes: "not_allowed" | "fee" | "free";
  changeFee?: number;
  refunds: "not_allowed" | "fee" | "free";
  refundFee?: number;
  seats: "paid" | "standard_free" | "all_free";
  meal: boolean;
  prices: PassengerPrice[];
  total: number;
  currency: string;
};

/** Flights that are sold together, with the fares to choose from, cheapest first. */
export type Offer = { id: string; owner: { code: string; name: string }; slices: Slice[]; fares: Fare[]; expiresAt: string };

/** Something a traveller can add to a fare, such as a bag or a seat. `amount` is per traveller for the whole trip. */
export type Extra = { code: string; name: string; description: string; amount: number; infants: boolean };

export type OrderPassenger = {
  id: string;
  type: "adult" | "child" | "infant";
  title: string;
  givenNames: string;
  surname: string;
  gender: "female" | "male";
  dateOfBirth: string;
  nationality: string;
  passportNumber: string | null;
  passportExpiresOn: string | null;
};

export type OrderRequest = {
  /** The booking item ID. The supplier must not book twice for the same key. */
  idempotencyKey: string;
  search: FlightSearch;
  offerId: string;
  fareCode: string;
  passengers: OrderPassenger[];
  extras: { code: string; passengerId: string }[];
  contact: { name: string; email: string; phone: string | null };
};

/**
 * `issued` only when every traveller has a ticket number. `pending` means the airline has the booking (PNR)
 * but has not issued the tickets yet; ask again with checkOrder.
 */
export type OrderAnswer =
  | { status: "issued"; pnr: string; tickets: { passengerId: string; number: string }[] }
  | { status: "pending"; pnr: string }
  | { status: "failed"; reason: string };

export type FlightProvider = {
  /** Shown to customers so they know when results are examples. */
  testData: boolean;
  search(search: FlightSearch): Promise<Offer[]>;
  /** Asks the supplier again for one offer, so the price shown when a fare is chosen is current. Null when it is gone. */
  getOffer(search: FlightSearch, offerId: string): Promise<Offer | null>;
  /** What can be added to this fare. */
  extras(offer: Offer, fare: Fare): Extra[];
  /** Books and pays the airline, then issues the tickets. */
  createOrder(request: OrderRequest): Promise<OrderAnswer>;
  /** Asks again about an order whose tickets were not issued yet. */
  checkOrder(pnr: string, request: OrderRequest): Promise<OrderAnswer>;
};
