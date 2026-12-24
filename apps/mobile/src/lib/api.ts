// Talks to the EW Travel API (the same server as the website). Money comes back in whole sen.
import { Platform } from "react-native";

/**
 * Set EXPO_PUBLIC_API_URL to the server. On a phone use the computer's Wi-Fi address,
 * for example http://192.168.1.20:3000. The Android emulator reaches the computer at 10.0.2.2.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === "android" ? "http://10.0.2.2:3000" : "http://localhost:3000")).replace(/\/$/, "");

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; token?: string | null } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: init.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "offline", "We could not reach EW Travel. Check your connection and try again.");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const e = data?.error;
    throw new ApiError(response.status, e?.code ?? "error", e?.message ?? "Something went wrong. Try again.", e?.fields);
  }
  return data as T;
}

export const money = (sen: number, currency = "MYR") =>
  `${currency === "MYR" ? "RM" : currency} ${(sen / 100).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const moneyShort = (sen: number, currency = "MYR") =>
  `${currency === "MYR" ? "RM" : currency} ${Math.round(sen / 100).toLocaleString("en-MY")}`;

// ---------- Shapes ----------

export type User = { id: string; kind: "customer" | "staff"; email: string; fullName: string; phone: string | null; locale: string; emailVerified: boolean };
export type Airport = { code: string; city: string; country: string };
export type Segment = { carrier: string; carrierName: string; flightNumber: string; from: string; to: string; departLocal: string; arriveLocal: string; durationMin: number };
export type Slice = { from: string; to: string; segments: Segment[]; durationMin: number };
export type Fare = { code: string; name: string; cabinBagKg: number; checkedBagKg: number; total: number; currency: string; refunds: string };
export type Offer = { id: string; owner: { code: string; name: string }; slices: Slice[]; fares: Fare[] };
export type HotelHit = {
  hotel: { id: string; name: string; stars: number; rating: number; reviews: number; city: string; country: string; area: string; distanceKm: number; amenities: string[]; currency: string };
  stay: { total: number; atHotel: number; rooms: { code: string; name: string; total: number }[] };
};
export type Booking = { reference: string; status: string; paymentStatus: string; title: string; totalAmount: number; currency: string; startsAt: string | null; createdAt: string; countryCode: string | null };
