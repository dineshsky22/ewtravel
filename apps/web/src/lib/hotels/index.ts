// Picks the hotel supplier. Until one is approved this is the test data, which is off in production unless
// ALLOW_TEST_HOTELS=true (for a demo site). A real supplier needs one file like test-provider.ts and one line here.
import "server-only";
import { hotelRooms, nightsBetween, type Params } from "@/lib/search";
import { testHotels } from "./test-provider";
import type { HotelProvider, HotelSearch } from "./types";

export function getHotelProvider(): HotelProvider | null {
  if (process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_HOTELS === "true") return testHotels;
  return null;
}

/** A checked search (see checkSearch in lib/search.ts) as the supplier needs it. */
export function toHotelSearch(v: Params): HotelSearch {
  const checkin = v.checkin ?? "";
  const checkout = v.checkout ?? "";
  return { destination: v.destination ?? "", checkin, checkout, nights: nightsBetween(checkin, checkout), rooms: hotelRooms(v) };
}
