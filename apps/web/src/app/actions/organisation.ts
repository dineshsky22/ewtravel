"use server";
// The organisation's own people: sending travel requests, deciding approval steps, and accepting quotations.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions/auth";
import { requireUser } from "@/lib/auth/current";
import { cancelRequest, createTravelRequest, decideRequest, readTravelRequestForm } from "@/lib/corporate/accounts";
import { acceptQuotation, declineQuotation } from "@/lib/corporate/quotations";
import { requestInfo } from "@/lib/request-info";
import { hasErrors, text } from "@/lib/validate";

const HOME = "/account/organisation";

export async function sendTravelRequest(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(`${HOME}/requests/new`);
  const { errors, values, input } = readTravelRequestForm(form);
  if (hasErrors(errors)) return { errors, values };
  const result = await createTravelRequest(user, input, await requestInfo());
  if (!result.ok) return { message: result.error, values };
  revalidatePath(HOME);
  redirect(`${HOME}/requests/${result.reference}?sent=1`);
}

export async function decideTravelRequest(_prev: FormState, form: FormData): Promise<FormState> {
  const reference = text(form.get("reference"));
  const user = await requireUser(`${HOME}/requests/${reference}`);
  const decision = text(form.get("decision")) === "rejected" ? "rejected" : "approved";
  const comment = text(form.get(decision === "rejected" ? "reason" : "comment")).slice(0, 1000) || null;
  const result = await decideRequest(user, reference, decision, comment, await requestInfo());
  if (!result.ok) return { message: result.error, values: { comment: comment ?? "", reason: comment ?? "" } };
  revalidatePath(HOME, "layout");
  redirect(`${HOME}/requests/${reference}?done=${decision}`);
}

export async function withdrawTravelRequest(_prev: FormState, form: FormData): Promise<FormState> {
  const reference = text(form.get("reference"));
  const user = await requireUser(`${HOME}/requests/${reference}`);
  const result = await cancelRequest(user, reference, await requestInfo());
  if (!result.ok) return { message: result.error };
  revalidatePath(HOME, "layout");
  redirect(`${HOME}/requests/${reference}?done=withdrawn`);
}

export async function acceptQuotationOnline(_prev: FormState, form: FormData): Promise<FormState> {
  const number = text(form.get("number"));
  const user = await requireUser(`${HOME}/quotations/${number}`);
  if (form.get("confirm") !== "on") return { errors: { confirm: "Tick the box to confirm." } };
  const result = await acceptQuotation(number, { by: "customer", user }, await requestInfo());
  if (!result.ok) return { message: result.error };
  revalidatePath(HOME, "layout");
  redirect(`/account/bookings/${result.booking}`);
}

export async function declineQuotationOnline(_prev: FormState, form: FormData): Promise<FormState> {
  const number = text(form.get("number"));
  const user = await requireUser(`${HOME}/quotations/${number}`);
  const result = await declineQuotation(number, { by: "customer", user }, text(form.get("reason")).slice(0, 500) || null, await requestInfo());
  if (!result.ok) return { message: result.error };
  revalidatePath(HOME, "layout");
  redirect(`${HOME}/quotations/${number}?done=declined`);
}
