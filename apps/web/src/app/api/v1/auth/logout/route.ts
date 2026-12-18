import { apiError, bearerToken } from "@/lib/api/http";
import { revokeSession } from "@/lib/auth/service";

export async function POST(request: Request) {
  const token = bearerToken(request);
  if (!token) return apiError(401, "unauthorized", "Send the session token as a Bearer token.");
  await revokeSession(token);
  return new Response(null, { status: 204 });
}
