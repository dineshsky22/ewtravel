// Airport suggestions for the apps: /api/v1/airports?q=kuala
import { apiOk } from "@/lib/api/http";
import { searchAirports } from "@/lib/airports";

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").slice(0, 60);
  return apiOk({ airports: searchAirports(q).map(({ code, city, country, tz }) => ({ code, city, country, timeZone: tz })) });
}
