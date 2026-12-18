import { apiError, apiOk, readJson } from "@/lib/api/http";
import { userJson } from "@/lib/api/user-json";
import { createSession, registerCustomer, userForSessionToken } from "@/lib/auth/service";
import { requestInfo } from "@/lib/request-info";
import { checkEmail, checkLocale, checkName, checkNewPassword, checkPhone, hasErrors, type FieldErrors } from "@/lib/validate";
import { appPlatform } from "../platform";

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return apiError(400, "bad_request", "Send a JSON body.");
  const errors: FieldErrors = {};
  const fullName = checkName(body.fullName, errors);
  const email = checkEmail(body.email, errors);
  const phone = checkPhone(body.phone, errors);
  const password = checkNewPassword(body.password, errors);
  const platform = appPlatform(body.platform, errors);
  if (hasErrors(errors) || !platform) return apiError(422, "invalid", "Some fields need fixing.", errors);

  const info = await requestInfo(request.headers);
  const result = await registerCustomer({ fullName, email, password, phone, locale: checkLocale(body.locale) }, info);
  if (!result.ok) return apiError(409, "email_taken", "An account with this email already exists.", { email: "Already registered." });
  const session = await createSession(result.userId, "customer", platform, info);
  const user = await userForSessionToken(session.token);
  return apiOk({ token: session.token, expiresAt: session.expiresAt, user: user && userJson(user) }, 201);
}
