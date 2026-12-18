import { apiError, readJson } from "@/lib/api/http";
import { requestPasswordReset } from "@/lib/auth/service";
import { requestInfo } from "@/lib/request-info";
import { checkEmail, hasErrors, type FieldErrors } from "@/lib/validate";

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return apiError(400, "bad_request", "Send a JSON body.");
  const errors: FieldErrors = {};
  const email = checkEmail(body.email, errors);
  if (hasErrors(errors)) return apiError(422, "invalid", "Some fields need fixing.", errors);
  await requestPasswordReset(email, await requestInfo(request.headers));
  return new Response(null, { status: 202 });
}
