"use server";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions/auth";
import { requireStaff } from "@/lib/auth/current";
import { parseMoney } from "@/lib/money";
import { createPromotion, normalizeCode, setPromotionActive } from "@/lib/promotions";
import { requestInfo } from "@/lib/request-info";
import { hasErrors, isUuid, text, type FieldErrors } from "@/lib/validate";

const TYPES = ["flight", "hotel", "package", "activity", "transport"] as const;
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export async function addPromotion(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("promotions.manage");
  const errors: FieldErrors = {};
  const values = Object.fromEntries(["code", "description", "kind", "value", "productType", "minSpend", "startsOn", "endsOn", "maxUses"].map((k) => [k, text(form.get(k))]));
  const code = normalizeCode(values.code!);
  if (!/^[A-Z0-9-]{3,20}$/.test(code)) errors.code = "Use 3 to 20 letters, digits or dashes.";
  if (values.description!.length < 3 || values.description!.length > 200) errors.description = "Say what it is for, in 3 to 200 characters.";
  const kind = values.kind === "amount" ? "amount" : "percent";
  const value = kind === "percent" ? (/^\d{1,3}$/.test(values.value!) ? Number(values.value) : 0) : parseMoney(values.value!) ?? 0;
  if (kind === "percent" && (value < 1 || value > 100)) errors.value = "Enter a percent from 1 to 100.";
  if (kind === "amount" && value < 1) errors.value = "Enter an amount, for example 50.00.";
  const productType = TYPES.find((t) => t === values.productType) ?? null;
  const minSpend = values.minSpend ? parseMoney(values.minSpend!) : null;
  if (values.minSpend && minSpend === null) errors.minSpend = "Enter an amount, for example 500.00.";
  if (!isDate(values.startsOn!)) errors.startsOn = "Choose the first day.";
  if (!isDate(values.endsOn!)) errors.endsOn = "Choose the last day.";
  else if (values.endsOn! < values.startsOn!) errors.endsOn = "The last day must be on or after the first day.";
  const maxUses = values.maxUses ? (/^\d{1,7}$/.test(values.maxUses!) ? Number(values.maxUses) : 0) : null;
  if (maxUses !== null && maxUses < 1) errors.maxUses = "Enter a whole number, or leave it empty for no limit.";
  if (hasErrors(errors)) return { errors, values };
  const result = await createPromotion({
    code, description: values.description!, kind, value, productType, minSpend, startsOn: values.startsOn!, endsOn: values.endsOn!, maxUses,
  }, actor, (await requestInfo()).ip);
  if (!result.ok) return { errors: { code: result.error }, values };
  revalidatePath("/admin/promotions");
  return { success: `Promotion ${code} created.` };
}

export async function togglePromotion(form: FormData): Promise<void> {
  const actor = await requireStaff("promotions.manage");
  const id = text(form.get("id"));
  if (!isUuid(id)) return;
  await setPromotionActive(id, form.get("active") === "true", actor, (await requestInfo()).ip);
  revalidatePath("/admin/promotions");
}
