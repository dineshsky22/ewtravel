"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions/auth";
import { requireStaff } from "@/lib/auth/current";
import { TENDER_STATUSES, isOneOf } from "@/lib/corporate/labels";
import { addTenderDocuments, createTender, readTenderForm, setTenderStatus, updateTender } from "@/lib/corporate/tenders";
import { requestInfo } from "@/lib/request-info";
import { hasErrors, text } from "@/lib/validate";

export async function saveTenderAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const reference = text(form.get("reference"));
  const { errors, values, input } = readTenderForm(form);
  if (hasErrors(errors)) return { errors, values };
  const ip = (await requestInfo()).ip;
  if (!reference) {
    const result = await createTender(input, form.getAll("documents"), actor.id, ip);
    if (!result.ok) return { errors: { documents: result.error }, values };
    revalidatePath("/admin/tenders");
    redirect(`/admin/tenders/${result.reference}`);
  }
  const result = await updateTender(reference, input, actor.id, ip);
  if (!result.ok) return { message: result.error, values };
  revalidatePath(`/admin/tenders/${reference}`);
  revalidatePath("/admin/tenders");
  return { success: "Saved." };
}

export async function tenderStatusAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const reference = text(form.get("reference"));
  const status = text(form.get("status"));
  const result = text(form.get("result")).slice(0, 4000) || null;
  if (!isOneOf(TENDER_STATUSES, status)) return { errors: { status: "Choose a status." } };
  const r = await setTenderStatus(reference, status, result, actor.id, (await requestInfo()).ip);
  if (!r.ok) return { errors: { result: r.error }, values: { status, result: result ?? "" } };
  revalidatePath(`/admin/tenders/${reference}`);
  revalidatePath("/admin/tenders");
  return { success: "Status saved." };
}

export async function tenderDocumentsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const reference = text(form.get("reference"));
  const r = await addTenderDocuments(reference, form.getAll("documents"), actor.id, (await requestInfo()).ip);
  if (!r.ok) return { errors: { documents: r.error } };
  revalidatePath(`/admin/tenders/${reference}`);
  return { success: "Uploaded." };
}
