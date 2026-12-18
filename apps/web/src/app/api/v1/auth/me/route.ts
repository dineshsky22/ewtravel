import { apiError, apiOk, bearerToken } from "@/lib/api/http";
import { userJson } from "@/lib/api/user-json";
import { userForSessionToken } from "@/lib/auth/service";

export async function GET(request: Request) {
  const token = bearerToken(request);
  const user = token ? await userForSessionToken(token) : null;
  if (!user) return apiError(401, "unauthorized", "Sign in again.");
  return apiOk({ user: userJson(user) });
}
