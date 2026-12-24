// The one shape every hotel supplier answers in. Money is whole sen. Dates are the hotel's local dates.
import type { RoomRequest } from "@/lib/search";

export type HotelSearch = { destination: string; checkin: string; checkout: string; nights: number; rooms: RoomRequest[] };

export const AMENITIES = {
  wifi: "Free Wi-Fi", pool: "Swimming pool", parking: "Parking", gym: "Gym", spa: "Spa", shuttle: "Airport shuttle",
  restaurant: "Restaurant", family: "Family rooms", beach: "Beach access",
} as const;
export type Amenity = keyof typeof AMENITIES;

/** How the hotel's taxes work: percentages of the room price, and fixed charges paid at the hotel. */
export type TaxRules = {
  lines: { name: string; percent: number }[];
  /** For example Malaysia's tourism tax: sen per room per night, paid at the hotel, foreign guests only. */
  atHotel?: { name: string; perRoomNight: number; note: string };
};

export type Hotel = {
  id: string;
  name: string;
  stars: number;
  /** Guest score out of 10. */
  rating: number;
  reviews: number;
  city: string;
  country: string;
  area: string;
  address: string;
  lat: number;
  lon: number;
  /** From the city centre. */
  distanceKm: number;
  amenities: Amenity[];
  description: string;
  checkInFrom: string;
  checkOutBy: string;
  currency: string;
  taxes: TaxRules;
};

export type Board = "room_only" | "breakfast";

/** One way to book a room type: board and cancellation terms, with the price of each night for 2 adults. */
export type RoomOption = {
  code: string;
  name: string;
  bed: string;
  sizeSqm: number;
  maxAdults: number;
  maxChildren: number;
  /** Guests in the room, not counting children under 2 in a cot. */
  maxOccupancy: number;
  board: Board;
  refundable: boolean;
  /** Last day to cancel free of charge, or null when the rate cannot be refunded. */
  freeCancelUntil: string | null;
  /** Room price per night, before taxes, for up to 2 adults. */
  nightly: number[];
  /** Rooms of this kind left at this rate. */
  left: number;
};

export type HotelResult = { hotel: Hotel; rooms: RoomOption[] };

export type HotelBookRequest = {
  /** The booking item ID. The supplier must not book twice for the same key. */
  idempotencyKey: string;
  hotelId: string;
  checkin: string;
  checkout: string;
  rooms: { code: string; adults: number; childAges: number[]; leadGuest: string }[];
  contact: { name: string; email: string; phone: string | null };
  specialRequests: string | null;
};
export type HotelBookAnswer = { status: "confirmed" | "failed"; supplierReference?: string; message?: string };

export type HotelProvider = {
  testData: boolean;
  /** What the supplier pays EW Travel, as a percent of the room price before taxes. */
  commissionPercent: number;
  book(request: HotelBookRequest): Promise<HotelBookAnswer>;
  cancel(supplierReference: string): Promise<{ ok: boolean }>;
  search(search: HotelSearch): Promise<HotelResult[]>;
  /** Asks again for one hotel, so prices on the room page are current. */
  getHotel(search: HotelSearch, hotelId: string): Promise<HotelResult | null>;
};
