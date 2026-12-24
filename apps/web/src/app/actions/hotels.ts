"use server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current";
import { cancelHotelBooking, createHotelBooking, readHotelCheckout } from "@/lib/hotels/booking";
import { formatMoney } from "@/lib/money";
import { requestInfo } from "@/lib/request-info";
import { hasErrors, text } from "@/lib/validate";
import type { FormState } from "./auth";

/** Saves the hotel booking and sends the customer to it to pay (or straight to it when paying at the hotel). */
export async function bookHotel(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { message: "You were signed out. Log in and try again." };
  if (user.kind !== "customer") return { message: "Staff accounts cannot book here." };
  const search = Object.fromEntries([...form.entries()].filter(([k]) => k.startsWith("s.")).map(([k, v]) => [k.slice(2), String(v)]));
  const choices = text(form.get("choices")).split(",").filter(Boolean);
  const { errors, values, input } = readHotelCheckout(form, choices.length);
  if (hasErrors(errors)) return { errors, values, message: "Some details need fixing. They are marked below." };
  const result = await createHotelBooking({ ...input, search, hotelId: text(form.get("hotelId")), choices }, user, await requestInfo());
  if (result.ok) redirect(`/account/bookings/${result.reference}?new=1`);
  if (result.error === "price_changed") {
    return { message: `The hotel changed the price. The stay now costs ${formatMoney(result.total)}. Check the new total and book again to accept it.`, values: { ...values, seen: String(result.total) } };
  }
  if (result.error === "promotion") return { errors: { promotionCode: result.message }, values };
  if (result.error === "pay_choice") return { errors: { payChoice: result.message }, values };
  return { message: "These rooms are no longer available. Go back to the hotel and choose again.", values };
}

/** Free cancellation by the customer, while the policy allows it. */
export async function cancelHotel(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { message: "You were signed out. Log in and try again." };
  const reference = text(form.get("reference"));
  const result = await cancelHotelBooking(user, reference, (await requestInfo()).ip);
  if (!result.ok) return { message: result.error };
  redirect(`/account/bookings/${reference}?cancelled=1`);
}
