import { apiError, readJson } from "@/lib/api/http";
import { resetPassword } from "@/lib/auth/service";
import { requestInfo } from "@/lib/request-info";
import { checkNewPassword, hasErrors, text, type FieldErrors } from "@/lib/validate";

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return apiError(400, "bad_request", "Send a JSON body.");
  const errors: FieldErrors = {};
  const password = checkNewPassword(body.password, errors);
  if (hasErrors(errors)) return apiError(422, "invalid", "Some fields need fixing.", errors);
  const ok = await resetPassword(text(body.token), password, await requestInfo(request.headers));
  if (!ok) return apiError(400, "invalid_token", "This link has expired or was already used.");
  return new Response(null, { status: 204 });
}
