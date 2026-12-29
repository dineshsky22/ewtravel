"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions/auth";
import { requireStaff } from "@/lib/auth/current";
import { readGroupForm, saveGroup } from "@/lib/corporate/groups";
import { requestInfo } from "@/lib/request-info";
import { hasErrors, text } from "@/lib/validate";

export async function saveGroupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const reference = text(form.get("reference")) || null;
  const { errors, values, input } = await readGroupForm(form);
  if (hasErrors(errors)) return { errors, values };
  const result = await saveGroup(reference, input, actor.id, (await requestInfo()).ip);
  if (!result.ok) return { message: result.error, values };
  revalidatePath("/admin/groups");
  if (!reference) redirect(`/admin/groups/${result.reference}`);
  revalidatePath(`/admin/groups/${reference}`);
  return { success: `Saved: ${input.members.length} people.` };
}
