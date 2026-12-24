// The travel assistant for the website and the apps. No sign-in needed; conversations are not stored.
import { apiError, apiOk, bearerToken, readJson } from "@/lib/api/http";
import { ask, readTurns } from "@/lib/assistant/service";
import { getCurrentUser } from "@/lib/auth/current";
import { userForSessionToken } from "@/lib/auth/service";
import { requestInfo } from "@/lib/request-info";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await readJson(request);
  const turns = readTurns(body?.messages);
  if (!turns) return apiError(400, "invalid", "Send the conversation, ending with your question.");
  const locale = body?.locale === "ms" ? "ms" : "en";
  const token = bearerToken(request);
  const user = token ? await userForSessionToken(token) : await getCurrentUser();
  const reply = await ask(turns, locale, { ip: (await requestInfo(request.headers)).ip, userId: user?.id ?? null });
  if (reply === "busy") return apiError(429, "busy", "You have asked a lot of questions in the last hour. Please try again later.");
  return apiOk(reply);
}
