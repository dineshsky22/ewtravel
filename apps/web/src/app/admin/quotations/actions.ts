"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions/auth";
import { requireStaff } from "@/lib/auth/current";
import { acceptQuotation, addVersion, createQuotation, declineQuotation, quotationSource, readVersionForm, sendQuotation } from "@/lib/corporate/quotations";
import { requestInfo } from "@/lib/request-info";
import { hasErrors, text } from "@/lib/validate";

function refresh(number: string) {
  revalidatePath(`/admin/quotations/${number}`);
  revalidatePath("/admin/quotations");
  revalidatePath("/admin/travel-requests", "layout");
}

export async function createQuotationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const { errors, values, input } = readVersionForm(form);
  if (hasErrors(errors)) return { errors, values };
  const kind = text(form.get("sourceKind")) === "enquiry" ? "enquiry" : "request";
  const source = await quotationSource(kind, text(form.get("sourceReference")));
  if (!source) return { message: "The request was not found.", values };
  const result = await createQuotation(source, input, actor.id, (await requestInfo()).ip);
  if (!result.ok) return { message: result.error, values };
  redirect(`/admin/quotations/${result.number}`);
}

export async function addVersionAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const number = text(form.get("number"));
  const { errors, values, input } = readVersionForm(form);
  if (hasErrors(errors)) return { errors, values };
  const result = await addVersion(number, input, actor.id, (await requestInfo()).ip);
  if (!result.ok) return { message: result.error, values };
  refresh(number);
  return { success: "New version saved. Send it when it is ready." };
}

export async function sendQuotationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const number = text(form.get("number"));
  const result = await sendQuotation(number, actor.id, (await requestInfo()).ip);
  if (!result.ok) return { message: result.error };
  refresh(number);
  return { success: "Sent." };
}

export async function staffAcceptAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  if (!actor.permissions.has("bookings.manage")) return { message: "You need permission to create bookings." };
  const number = text(form.get("number"));
  const note = text(form.get("note")).slice(0, 500);
  if (note.length < 5) return { errors: { note: "Say how the customer accepted, for example \"Email from Puan Aminah, 3 Jan\"." }, values: { note } };
  const result = await acceptQuotation(number, { by: "staff", actor, note }, await requestInfo());
  if (!result.ok) return { message: result.error, values: { note } };
  refresh(number);
  return { success: `Accepted. Booking ${result.booking} was made.` };
}

export async function staffDeclineAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const number = text(form.get("number"));
  const result = await declineQuotation(number, { by: "staff", actor, note: "" }, text(form.get("reason")).slice(0, 500) || null, await requestInfo());
  if (!result.ok) return { message: result.error };
  refresh(number);
  return { success: "Marked as declined." };
}
