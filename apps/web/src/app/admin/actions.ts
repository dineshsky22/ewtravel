"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions/auth";
import { setUserRoles, setUserStatus } from "@/lib/auth/admin";
import { requireStaff } from "@/lib/auth/current";
import { inviteStaff } from "@/lib/auth/service";
import { requestInfo } from "@/lib/request-info";
import { checkEmail, checkName, hasErrors, text, type FieldErrors } from "@/lib/validate";
import { manageableRoleIds } from "@/lib/auth/admin";

export async function changeStatus(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff();
  const userId = text(form.get("userId"));
  const status = form.get("status") === "suspended" ? "suspended" : "active";
  const result = await setUserStatus(actor, userId, status, await requestInfo());
  if (!result.ok) return { message: result.error };
  revalidatePath(`/admin/users/${userId}`);
  return { success: status === "suspended" ? "Account suspended and signed out." : "Account reactivated." };
}

export async function changeRoles(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("roles.assign");
  const userId = text(form.get("userId"));
  const roleIds = form.getAll("roleId").filter((v): v is string => typeof v === "string");
  const result = await setUserRoles(actor, userId, roleIds, await requestInfo());
  if (!result.ok) return { message: result.error };
  revalidatePath(`/admin/users/${userId}`);
  return { success: "Roles saved. They apply from the person's next page load." };
}

export async function addStaff(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("staff.manage");
  const errors: FieldErrors = {};
  const fullName = checkName(form.get("fullName"), errors);
  const email = checkEmail(form.get("email"), errors);
  const values = { fullName, email };
  if (hasErrors(errors)) return { errors, values };

  const wanted = form.getAll("roleId").filter((v): v is string => typeof v === "string");
  const allowed = actor.permissions.has("roles.assign") ? await manageableRoleIds(actor) : new Set<string>();
  if (wanted.some((id) => !allowed.has(id))) return { message: "You cannot give one of the selected roles.", values };

  const result = await inviteStaff({ fullName, email, roleIds: wanted }, actor.id, await requestInfo());
  if (!result.ok) return { errors: { email: "An account with this email already exists." }, values };
  redirect(`/admin/users/${result.userId}?invited=1`);
}
