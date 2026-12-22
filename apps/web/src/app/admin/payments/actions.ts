"use server";
import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/actions/auth";
import { requireStaff } from "@/lib/auth/current";
import { PAYMENT_STATE } from "@/lib/bookings/labels";
import { parseMoney } from "@/lib/money";
import { checkPayment, checkRefund, refundPayment } from "@/lib/payments/service";
import { requestInfo } from "@/lib/request-info";
import { isUuid, text, type FieldErrors } from "@/lib/validate";

function refresh() {
  revalidatePath("/admin/bookings", "layout");
  revalidatePath("/admin/payments");
}

export async function checkPaymentWithStripe(_prev: FormState, form: FormData): Promise<FormState> {
  await requireStaff("payments.read");
  const id = text(form.get("paymentId"));
  if (!isUuid(id)) return { message: "Payment not found." };
  const result = await checkPayment(id);
  refresh();
  return result.ok ? { success: `Stripe says: ${PAYMENT_STATE[result.state]}.` } : { message: result.error };
}

export async function checkRefundWithStripe(_prev: FormState, form: FormData): Promise<FormState> {
  await requireStaff("payments.read");
  const id = text(form.get("refundId"));
  if (!isUuid(id)) return { message: "Refund not found." };
  const result = await checkRefund(id);
  refresh();
  return result.ok ? { success: "Checked with Stripe." } : { message: result.error };
}

export async function refund(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("payments.refund");
  const paymentId = text(form.get("paymentId"));
  if (!isUuid(paymentId)) return { message: "Payment not found." };
  const method = form.get("method") === "bank_transfer" ? "bank_transfer" : "gateway";
  const amountText = text(form.get("amount"));
  const reason = text(form.get("reason")).slice(0, 500);
  const bankReference = text(form.get("bankReference")).slice(0, 100) || null;
  const values = { amount: amountText, reason, method, bankReference: bankReference ?? "" };
  const errors: FieldErrors = {};
  const amount = parseMoney(amountText);
  if (!amount) errors.amount = "Enter an amount in RM, for example 150.00.";
  if (reason.length < 3) errors.reason = "Say why, for example the case number.";
  if (method === "bank_transfer" && !bankReference) errors.bankReference = "Add the bank transfer reference.";
  if (Object.keys(errors).length || !amount) return { errors, values };
  const result = await refundPayment(actor, { paymentId, amount, reason, method, bankReference }, (await requestInfo()).ip);
  refresh();
  if (!result.ok) return { message: result.error, values };
  return { success: result.note ?? (method === "bank_transfer" ? "Refund recorded. The customer was emailed." : "Refunded through Stripe. The customer was emailed.") };
}
