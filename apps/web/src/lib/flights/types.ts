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

export type FlightProvider = {
  /** Shown to customers so they know when results are examples. */
  testData: boolean;
  search(search: FlightSearch): Promise<Offer[]>;
  /** Asks the supplier again for one offer, so the price shown when a fare is chosen is current. Null when it is gone. */
  getOffer(search: FlightSearch, offerId: string): Promise<Offer | null>;
};
