import { apiError, apiOk, readJson } from "@/lib/api/http";
import { userJson } from "@/lib/api/user-json";
import { authenticate, createSession, userForSessionToken } from "@/lib/auth/service";
import { requestInfo } from "@/lib/request-info";
import { checkEmail, hasErrors, type FieldErrors } from "@/lib/validate";
import { appPlatform } from "../platform";

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return apiError(400, "bad_request", "Send a JSON body.");
  const errors: FieldErrors = {};
  const email = checkEmail(body.email, errors);
  const password = typeof body.password === "string" ? body.password : "";
  if (!password) errors.password = "Enter your password.";
  const platform = appPlatform(body.platform, errors);
  if (hasErrors(errors) || !platform) return apiError(422, "invalid", "Some fields need fixing.", errors);

  const info = await requestInfo(request.headers);
  const result = await authenticate(email, password, info);
  if (!result.ok) {
    return result.error === "locked"
      ? apiError(429, "locked", "Too many attempts. Wait 15 minutes, or reset your password.")
      : apiError(401, "invalid_login", "The email or password is not right.");
  }
  const session = await createSession(result.userId, result.kind, platform, info);
  const user = await userForSessionToken(session.token);
  return apiOk({ token: session.token, expiresAt: session.expiresAt, user: user && userJson(user) });
}
