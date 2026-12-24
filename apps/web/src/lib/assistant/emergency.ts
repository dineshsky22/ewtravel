// Emergency questions never go to the AI. They get the checked numbers from the SOS database and the SOS page.
import "server-only";
import { publicSos, type PublicContact } from "@/lib/sos";

const EMERGENCY = /\b(emergency|emergencies|sos|help me|need help|accident|ambulance|police|robbed|mugged|stolen|attacked|assault|injured|hurt|bleeding|unconscious|heart attack|fire|drowning|kidnapped|missing person|lost my passport|danger|kecemasan|tolong|kemalangan|polis|bomba|ambulans|dirompak|dicuri|cedera|pengsan|bahaya)\b/i;

export const isEmergency = (text: string) => EMERGENCY.test(text);

export type SosAnswer = { code: string | null; country: string | null; url: string; contacts: Pick<PublicContact, "label" | "number" | "sourceName" | "verifiedOn">[] };

/** The SOS page for the country named in the message, with its checked numbers, or the SOS page alone. */
export async function sosAnswer(text: string): Promise<SosAnswer> {
  const lower = text.toLowerCase();
  const countries = await publicSos();
  const found = countries.find((c) => lower.includes(c.name.toLowerCase()) || lower.includes(c.nameMs.toLowerCase()));
  if (!found) return { code: null, country: null, url: "/sos", contacts: [] };
  return {
    code: found.code, country: found.name, url: `/sos?country=${found.code}`,
    contacts: found.contacts.map(({ label, number, sourceName, verifiedOn }) => ({ label, number, sourceName, verifiedOn })),
  };
}
