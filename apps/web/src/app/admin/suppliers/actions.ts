"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions/auth";
import { requireStaff } from "@/lib/auth/current";
import { readSupplierForm, saveSupplier } from "@/lib/suppliers/admin";
import { requestInfo } from "@/lib/request-info";
import { hasErrors, isUuid, text } from "@/lib/validate";

export async function saveSupplierAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("suppliers.manage");
  const id = text(form.get("id"));
  const { errors, values, input } = readSupplierForm(form);
  if (hasErrors(errors)) return { errors, values };
  const result = await saveSupplier(isUuid(id) ? id : null, input, actor.id, (await requestInfo()).ip);
  if (!result.ok) return { message: result.error, values };
  revalidatePath("/admin/suppliers");
  if (!isUuid(id)) redirect("/admin/suppliers");
  revalidatePath(`/admin/suppliers/${id}`);
  return { success: "Saved." };
}
