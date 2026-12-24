// SOS numbers are saved on the phone each time the app can reach EW Travel, so they still show in flight mode
// or without signal. The numbers come only from the server's published, checked list.
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { api } from "./api";

export type SosContact = { service: string; label: string; number: string; note: string | null; sourceName: string; sourceUrl: string; verifiedOn: string };
export type SosEmbassy = {
  name: string; city: string; address: string | null; phone: string | null; emergencyPhone: string | null; email: string | null;
  website: string | null; sourceName: string; sourceUrl: string; verifiedOn: string;
};
export type SosCountry = { code: string; name: string; nameMs: string; safetyInfo: string; safetyInfoMs: string; contacts: SosContact[]; embassies: SosEmbassy[] };
export type SosData = { updatedAt: string; countries: SosCountry[]; support: { phone: string; whatsapp: string; email: string; hours: string } };

const NAME = "sos-numbers.json";

export const SERVICE_NAMES: Record<string, string> = {
  general: "Emergency (all services)", police: "Police", ambulance: "Ambulance", fire: "Fire and rescue", tourist_police: "Tourist police", other: "Other help line",
};

/** Digits and a leading + only, for the phone's dialler. */
export const dialString = (number: string) => number.replace(/[^\d+]/g, "");

const valid = (d: unknown): d is SosData => !!d && Array.isArray((d as SosData).countries) && typeof (d as SosData).updatedAt === "string";

export async function readSaved(): Promise<SosData | null> {
  try {
    const raw = Platform.OS === "web" ? globalThis.localStorage?.getItem(NAME) ?? null : await (async () => {
      const f = new File(Paths.document, NAME);
      return f.exists ? f.text() : null;
    })();
    const data: unknown = raw ? JSON.parse(raw) : null;
    return valid(data) ? data : null;
  } catch {
    return null;
  }
}

async function save(data: SosData) {
  const raw = JSON.stringify(data);
  if (Platform.OS === "web") { globalThis.localStorage?.setItem(NAME, raw); return; }
  const f = new File(Paths.document, NAME);
  if (!f.exists) f.create();
  f.write(raw);
}

/** Downloads the latest numbers and saves them. Throws when offline; the saved copy stays as it was. */
export async function refreshSos(): Promise<SosData> {
  const data = await api<SosData>("/api/v1/sos");
  if (!valid(data)) throw new Error("bad data");
  await save(data);
  return data;
}

/** The country the phone is in, from its location, or null if the person says no or it cannot tell. */
export async function countryFromLocation(): Promise<string | null> {
  const Location = await import("expo-location");
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") return null;
  const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
  const [place] = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
  return place?.isoCountryCode?.toUpperCase() ?? null;
}
