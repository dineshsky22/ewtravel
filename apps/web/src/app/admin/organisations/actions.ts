"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions/auth";
import { requireStaff } from "@/lib/auth/current";
import {
  addMember, readOrganisationForm, readRoles, readStepsForm, removeMember, saveOrganisation, setApprovalSteps, setMemberRoles,
} from "@/lib/corporate/accounts";
import { requestInfo } from "@/lib/request-info";
import { checkEmail, checkName, hasErrors, isUuid, text, type FieldErrors } from "@/lib/validate";

const ip = async () => (await requestInfo()).ip;

export async function saveOrganisationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const id = text(form.get("id"));
  const { errors, values, input } = readOrganisationForm(form);
  if (hasErrors(errors)) return { errors, values };
  const result = await saveOrganisation(isUuid(id) ? id : null, input, actor.id, await ip());
  if (!result.ok) return { errors: { name: result.error }, values };
  revalidatePath("/admin/organisations");
  if (!isUuid(id)) redirect(`/admin/organisations/${result.id}`);
  revalidatePath(`/admin/organisations/${id}`);
  return { success: "Saved." };
}

export async function addMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const organisationId = text(form.get("organisationId"));
  const errors: FieldErrors = {};
  const fullName = checkName(form.get("fullName"), errors);
  const email = checkEmail(form.get("email"), errors);
  const jobTitle = text(form.get("jobTitle")).slice(0, 120) || null;
  const roles = readRoles(form, errors);
  const values = { fullName, email, jobTitle: jobTitle ?? "", roles: roles.join(",") };
  if (hasErrors(errors)) return { errors, values };
  if (!isUuid(organisationId)) return { message: "This organisation no longer exists." };
  const result = await addMember(organisationId, { email, fullName, jobTitle, roles }, actor.id, await requestInfo());
  if (!result.ok) return { errors: { email: result.error }, values };
  revalidatePath(`/admin/organisations/${organisationId}`);
  return { success: `${fullName} was added. They got an email.` };
}

export async function memberRolesAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const organisationId = text(form.get("organisationId"));
  const errors: FieldErrors = {};
  const roles = readRoles(form, errors);
  if (hasErrors(errors)) return { errors };
  const result = await setMemberRoles(organisationId, text(form.get("userId")), roles, actor.id, await ip());
  if (!result.ok) return { message: result.error };
  revalidatePath(`/admin/organisations/${organisationId}`);
  return { success: "Roles saved." };
}

export async function removeMemberAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const organisationId = text(form.get("organisationId"));
  const result = await removeMember(organisationId, text(form.get("userId")), actor.id, await ip());
  if (!result.ok) return { message: result.error };
  revalidatePath(`/admin/organisations/${organisationId}`);
  return { success: "Removed." };
}

export async function saveStepsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("corporate.manage");
  const organisationId = text(form.get("organisationId"));
  const { errors, steps } = readStepsForm(form);
  const values = Object.fromEntries([...form.entries()].filter(([k]) => k.startsWith("step")).map(([k, v]) => [k, String(v)]));
  if (hasErrors(errors)) return { errors, values };
  if (!isUuid(organisationId)) return { message: "This organisation no longer exists." };
  await setApprovalSteps(organisationId, steps, actor.id, await ip());
  revalidatePath(`/admin/organisations/${organisationId}`);
  return { success: steps.length ? `Saved: ${steps.length} step${steps.length > 1 ? "s" : ""}. New requests follow it.` : "Saved: no steps, so new requests are approved straight away." };
}
