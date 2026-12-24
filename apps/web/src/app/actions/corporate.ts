"use server";
import { getCurrentUser } from "@/lib/auth/current";
import { createEnquiry, createPackageEnquiry, readEnquiryForm, readPackageEnquiry } from "@/lib/corporate/service";
import { makeT } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { requestInfo } from "@/lib/request-info";
import { hasErrors, type FieldErrors } from "@/lib/validate";

export type EnquiryState = { errors?: FieldErrors; message?: string; values?: Record<string, string>; reference?: string; email?: string } | undefined;

/** The quotation request form on the business page. Messages come back in the visitor's language. */
export async function sendEnquiry(_prev: EnquiryState, form: FormData): Promise<EnquiryState> {
  const locale = await getLocale();
  const t = makeT(locale);
  // A field people cannot see. Only robots fill it in; they get a normal-looking answer and nothing is saved.
  if (String(form.get("website") ?? "")) return { reference: "QR-RECEIVED" };

  const { errors, values, input } = readEnquiryForm(form);
  const translate = (e: FieldErrors) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, t(v ?? "")]));
  if (hasErrors(errors)) return { errors: translate(errors), values, message: t("Please check the highlighted fields.") };

  const user = await getCurrentUser();
  const result = await createEnquiry(input, form.getAll("documents"), locale, user?.id ?? null, await requestInfo());
  if (!result.ok) {
    const message = t(result.error, result.values);
    return result.field ? { errors: { [result.field]: message }, values, message: t("Please check the highlighted fields.") } : { message, values };
  }
  return { reference: result.reference, email: input.email };
}

/** The quote or enquiry form on a holiday package page. */
export async function sendPackageEnquiry(_prev: EnquiryState, form: FormData): Promise<EnquiryState> {
  const locale = await getLocale();
  const t = makeT(locale);
  if (String(form.get("website") ?? "")) return { reference: "QR-RECEIVED" };
  const { errors, values, input } = readPackageEnquiry(form);
  const translate = (e: FieldErrors) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, t(v ?? "")]));
  if (hasErrors(errors)) return { errors: translate(errors), values, message: t("Please check the highlighted fields.") };
  const user = await getCurrentUser();
  const result = await createPackageEnquiry(input, locale, user?.id ?? null, await requestInfo());
  if (!result.ok) return { message: t(result.error, result.values), values };
  return { reference: result.reference, email: input.email };
}
