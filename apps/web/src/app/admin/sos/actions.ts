"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions/auth";
import { requireStaff } from "@/lib/auth/current";
import { requestInfo } from "@/lib/request-info";
import {
  addSosCountry, readContact, readEmbassy, removeSosRow, saveContact, saveEmbassy, saveSosCountry, saveSupport,
} from "@/lib/sos";
import { hasErrors, isUuid, text } from "@/lib/validate";

const values = (form: FormData) => Object.fromEntries([...form.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
const codeOf = (form: FormData) => text(form.get("code")).toUpperCase();
const refresh = (code?: string) => {
  revalidatePath("/admin/sos");
  if (code) revalidatePath(`/admin/sos/${code}`);
  revalidatePath("/sos");
};

export async function addCountry(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("sos.manage");
  const code = codeOf(form);
  const result = await addSosCountry(code, actor, (await requestInfo()).ip);
  if (!result.ok) return { errors: { code: result.error } };
  refresh();
  redirect(`/admin/sos/${code}`);
}

export async function saveCountry(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("sos.manage");
  const code = codeOf(form);
  await saveSosCountry(code, {
    safetyInfo: text(form.get("safetyInfo")).slice(0, 4000),
    safetyInfoMs: text(form.get("safetyInfoMs")).slice(0, 4000),
    isPublished: form.get("isPublished") === "on",
  }, actor, (await requestInfo()).ip);
  refresh(code);
  return { success: "Saved." };
}

export async function saveNumber(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("sos.manage");
  const code = codeOf(form);
  const id = text(form.get("id"));
  const { errors, value } = readContact(form);
  if (hasErrors(errors)) return { errors, values: values(form) };
  if (!(await saveContact(code, isUuid(id) ? id : null, value, actor, (await requestInfo()).ip))) return { message: "That number was removed. Go back and add it again.", values: values(form) };
  refresh(code);
  redirect(`/admin/sos/${code}`);
}

export async function saveMission(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("sos.manage");
  const code = codeOf(form);
  const id = text(form.get("id"));
  const { errors, value } = readEmbassy(form);
  if (hasErrors(errors)) return { errors, values: values(form) };
  if (!(await saveEmbassy(code, isUuid(id) ? id : null, value, actor, (await requestInfo()).ip))) return { message: "That embassy was removed. Go back and add it again.", values: values(form) };
  refresh(code);
  redirect(`/admin/sos/${code}`);
}

export async function removeRow(form: FormData): Promise<void> {
  const actor = await requireStaff("sos.manage");
  const code = codeOf(form);
  const id = text(form.get("id"));
  if (!isUuid(id)) return;
  await removeSosRow(form.get("kind") === "embassy" ? "embassy" : "contact", code, id, actor, (await requestInfo()).ip);
  refresh(code);
}

export async function saveSupportLine(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("sos.manage");
  const v = { phone: text(form.get("phone")).slice(0, 30), whatsapp: text(form.get("whatsapp")).slice(0, 30), email: text(form.get("email")).slice(0, 200), hours: text(form.get("hours")).slice(0, 100) };
  const errors: Record<string, string> = {};
  for (const k of ["phone", "whatsapp"] as const) if (v[k] && !/^\+[0-9][0-9 ()-]{5,24}$/.test(v[k])) errors[k] = "Enter the number with the country code, for example +60 3 1234 5678.";
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errors.email = "Enter an email address.";
  if (Object.keys(errors).length) return { errors, values: v };
  await saveSupport(v, actor, (await requestInfo()).ip);
  refresh();
  return { success: "Support line saved." };
}
