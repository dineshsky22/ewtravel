"use server";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions/auth";
import { requireStaff } from "@/lib/auth/current";
import { ENQUIRY_STATUSES, isOneOf } from "@/lib/corporate/labels";
import { updateEnquiry } from "@/lib/corporate/service";
import { requestInfo } from "@/lib/request-info";
import { text } from "@/lib/validate";

export async function saveEnquiry(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("enquiries.manage");
  const reference = text(form.get("reference"));
  const status = text(form.get("status"));
  const note = text(form.get("staffNote"));
  if (!isOneOf(ENQUIRY_STATUSES, status)) return { errors: { status: "Choose a status." } };
  if (note.length > 4000) return { errors: { staffNote: "Use at most 4000 characters." }, values: { staffNote: note } };
  const ok = await updateEnquiry(reference, status, note || null, actor.id, (await requestInfo()).ip);
  if (!ok) return { message: "This request no longer exists." };
  revalidatePath(`/admin/enquiries/${reference}`);
  revalidatePath("/admin/enquiries");
  return { success: "Saved." };
}
