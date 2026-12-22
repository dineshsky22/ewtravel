"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current";
import { bookingProblem, readBookingForm } from "@/lib/bookings/form";
import { createBooking, openCase } from "@/lib/bookings/service";
import { getLocale } from "@/lib/locale";
import { startPayment } from "@/lib/payments/service";
import { requestInfo } from "@/lib/request-info";
import { hasErrors, text } from "@/lib/validate";
import type { FormState } from "./auth";

export async function bookOnline(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { message: "You were signed out. Log in and try again." };
  if (user.kind !== "customer") return { message: "Staff book for customers in the staff admin, under Bookings." };
  const { valid, errors, input, values } = readBookingForm(form);
  if (!valid) return { message: "Something is missing. Reload the page and try again.", values };
  if (hasErrors(errors)) return { errors, values };
  const result = await createBooking(input, user, "customer", await requestInfo());
  if (!result.ok) return bookingProblem(result, input, values);
  redirect(`/account/bookings/${result.reference}?new=1`);
}

export async function requestCase(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { message: "You were signed out. Log in and try again." };
  const reference = text(form.get("reference"));
  const kind = form.get("kind") === "cancellation" ? "cancellation" : "change";
  const message = text(form.get("message"));
  const values = { kind, message };
  if (message.length < 5) return { errors: { message: "Tell us what you need." }, values };
  if (message.length > 2000) return { errors: { message: "Use at most 2000 characters." }, values };
  const result = await openCase(user, reference, kind, message, await requestInfo());
  if (!result.ok) return { message: result.error, values };
  revalidatePath(`/account/bookings/${reference}`);
  return { success: `We received your request. Your case number is ${result.caseNumber}.` };
}

/** Sends the customer to Stripe's payment page. Card details are typed there, never here. */
export async function payBooking(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { message: "You were signed out. Log in and try again." };
  const reference = text(form.get("reference"));
  const choice = form.get("choice") === "deposit" ? "deposit" : "full";
  const result = await startPayment(user, reference, choice, await getLocale());
  if (!result.ok) {
    revalidatePath(`/account/bookings/${reference}`);
    return { message: result.error };
  }
  redirect(result.url);
}
