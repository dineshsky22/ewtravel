"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions/auth";
import { getDb } from "@/db/client";
import { bookings } from "@/db/schema";
import { requireStaff } from "@/lib/auth/current";
import { bookingProblem, readBookingForm } from "@/lib/bookings/form";
import { BOOKING_STATUS, type BookingStatus } from "@/lib/bookings/labels";
import { createBooking, fulfilBooking, setBookingStatus, setItemFulfilment, updateCase, type ChangeResult } from "@/lib/bookings/service";
import { requestInfo } from "@/lib/request-info";
import { hasErrors, isUuid, text } from "@/lib/validate";

function done(result: ChangeResult, success: string): FormState {
  // Refresh also after a problem, because part of the work may be saved (one item sent, the next failed).
  revalidatePath("/admin/bookings", "layout");
  return result.ok ? { success } : { message: result.error };
}

export async function bookForCustomer(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("bookings.manage");
  const { valid, errors, input, values } = readBookingForm(form);
  if (!valid) return { message: "Something is missing. Reload the page and try again.", values };
  if (hasErrors(errors)) return { errors, values };
  const result = await createBooking(input, actor, "staff", await requestInfo());
  if (!result.ok) return bookingProblem(result, input, values);
  redirect(`/admin/bookings/${result.reference}`);
}

export async function sendToSupplier(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("bookings.manage");
  const id = text(form.get("bookingId"));
  if (!isUuid(id)) return { message: "Booking not found." };
  return done(await fulfilBooking(id, actor.id, (await requestInfo()).ip), "Sent to the supplier.");
}

export async function changeBookingStatus(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("bookings.manage");
  const id = text(form.get("bookingId"));
  const to = text(form.get("status"));
  if (!isUuid(id) || !Object.hasOwn(BOOKING_STATUS, to)) return { message: "Booking not found." };
  return done(await setBookingStatus(id, to as BookingStatus, actor.id, (await requestInfo()).ip), "Booking updated.");
}

export async function updateItem(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("bookings.manage");
  const id = text(form.get("itemId"));
  const to = (["requested", "confirmed", "issued", "failed"] as const).find((s) => s === form.get("status"));
  if (!isUuid(id) || !to) return { message: "Item not found." };
  const reference = text(form.get("supplierReference")).slice(0, 100) || null;
  return done(await setItemFulfilment(id, to, reference, actor, (await requestInfo()).ip), "Item updated.");
}

export async function answerCase(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("cases.manage");
  const id = text(form.get("caseId"));
  const to = (["in_progress", "approved", "rejected"] as const).find((s) => s === form.get("status"));
  if (!isUuid(id) || !to) return { message: "Request not found." };
  const resolution = text(form.get("resolution")).slice(0, 2000);
  const result = await updateCase(id, to, resolution, actor, (await requestInfo()).ip);
  return { ...done(result, to === "in_progress" ? "The request is yours." : "Reply sent."), values: { resolution: result.ok ? "" : resolution } };
}

/** Opens the booking whose exact reference was typed. */
export async function findBooking(form: FormData): Promise<void> {
  await requireStaff("bookings.read");
  const q = text(form.get("q"));
  const [exact] = await getDb().select({ reference: bookings.reference }).from(bookings).where(eq(bookings.reference, q.toUpperCase()));
  redirect(exact ? `/admin/bookings/${exact.reference}` : `/admin/bookings?${new URLSearchParams({ q, status: text(form.get("status")) })}`);
}

export async function checkFlightTickets(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("bookings.manage");
  const id = text(form.get("itemId"));
  if (!isUuid(id)) return { message: "Item not found." };
  const { checkTicketing } = await import("@/lib/flights/booking");
  const result = await checkTicketing(id, actor, (await requestInfo()).ip);
  if (!result.ok) return { message: result.error };
  return result.status === "issued" ? { success: "The airline issued the tickets. The customer has been emailed the e-ticket." }
    : result.status === "failed" ? { message: "The airline says these seats could not be booked." }
    : { success: "The airline has not issued the tickets yet. Check again later." };
}
