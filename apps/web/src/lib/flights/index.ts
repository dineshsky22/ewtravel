// Picks the flight supplier. Until a supplier account is approved this is the test data, which is off in production
// unless ALLOW_TEST_FLIGHTS=true (for a demo site). A real supplier needs one file like test-provider.ts and one line here.
import "server-only";
import { flightLegs, type Params } from "@/lib/search";
import { testFlights } from "./test-provider";
import type { Cabin, FlightProvider, FlightSearch } from "./types";

export function getFlightProvider(): FlightProvider | null {
  if (process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_FLIGHTS === "true") return testFlights;
  return null;
}

/** A checked search (see checkSearch in lib/search.ts) as the supplier needs it. */
export function toFlightSearch(v: Params): FlightSearch {
  return {
    legs: flightLegs(v),
    passengers: { adults: Number(v.adults) || 1, children: Number(v.children) || 0, infants: Number(v.infants) || 0 },
    cabin: (v.cabin ?? "economy") as Cabin,
  };
}
