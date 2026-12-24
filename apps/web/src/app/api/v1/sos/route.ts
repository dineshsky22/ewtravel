// Published SOS numbers for every country, for the apps to save on the phone and use offline. No sign-in needed.
import { apiOk } from "@/lib/api/http";
import { getSupport, publicSos } from "@/lib/sos";

export const dynamic = "force-dynamic";

export async function GET() {
  const [countries, support] = await Promise.all([publicSos(), getSupport()]);
  return apiOk({ updatedAt: new Date().toISOString(), countries, support });
}
