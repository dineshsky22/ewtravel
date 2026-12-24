// Reads the shared booking form, for customers and for staff.
import "server-only";
import { addDays, MAX_DAYS_AHEAD, todayMY } from "@/lib/search";
import { checkEmail, checkName, checkPhone, isUuid, text, type FieldErrors } from "@/lib/validate";
import { formatMoney } from "@/lib/money";
import type { BookingInput, CreateResult } from "./service";

const MAX_QUANTITY = 50;

export function readBookingForm(form: FormData) {
  const errors: FieldErrors = {};
  const raw = (name: string) => (typeof form.get(name) === "string" ? (form.get(name) as string) : "");
  const startsOn = text(form.get("startsOn"));
  const today = todayMY();
  const real = /^\d{4}-\d{2}-\d{2}$/.test(startsOn) && !Number.isNaN(Date.parse(startsOn)) && new Date(startsOn).toISOString().startsWith(startsOn);
  if (!real) errors.startsOn = "Choose the date.";
  else if (startsOn < today) errors.startsOn = "The date cannot be in the past.";
  else if (startsOn > addDays(today, MAX_DAYS_AHEAD)) errors.startsOn = `The date must be within ${MAX_DAYS_AHEAD} days.`;

  // Packages with price types send one count per type ("pt.<key>") instead of a single quantity.
  const lines = [...form.entries()].filter(([k]) => k.startsWith("pt.")).map(([k, v]) => ({ key: k.slice(3), quantity: /^\d{1,2}$/.test(String(v)) ? Number(v) : 0 }));
  const quantity = lines.length ? lines.reduce((s, l) => s + l.quantity, 0) : /^\d{1,3}$/.test(text(form.get("quantity"))) ? Number(form.get("quantity")) : 0;
  if (quantity < 1 || quantity > MAX_QUANTITY) errors.quantity = lines.length ? "Choose at least one traveller." : `Choose between 1 and ${MAX_QUANTITY}.`;

  const contactName = checkName(form.get("contactName"), errors, "contactName");
  const contactEmail = checkEmail(form.get("contactEmail"), errors, "contactEmail");
  const contactPhone = checkPhone(form.get("contactPhone"), errors, "contactPhone");
  const travellers = raw("travellers").split(/\r?\n/).map((n) => n.trim().replace(/\s+/g, " ")).filter(Boolean);
  if (!travellers.length) errors.travellers = "Enter at least one traveller.";
  else if (travellers.length > MAX_QUANTITY) errors.travellers = `Enter at most ${MAX_QUANTITY} travellers.`;
  else if (travellers.some((n) => n.length < 2 || n.length > 120)) errors.travellers = "Each name must have 2 to 120 characters.";
  const note = text(form.get("note"));
  if (note.length > 1000) errors.note = "Use at most 1000 characters.";

  const unitAmount = /^\d{1,12}$/.test(raw("unitAmount")) ? Number(raw("unitAmount")) : -1;
  const productId = raw("productId");
  const submissionKey = raw("submissionKey");
  const valid = isUuid(productId) && isUuid(submissionKey);
  const expectedTotal = lines.length ? (/^\d{1,12}$/.test(raw("expectedTotal")) ? Number(raw("expectedTotal")) : -1) : unitAmount * quantity;
  const input: BookingInput = {
    productId, submissionKey, quantity, startsOn, contactName, contactEmail, contactPhone, travellers,
    note: note || null, expectedTotal, ...(lines.length ? { lines } : {}),
  };
  const values: Record<string, string> = {
    startsOn, contactName, contactEmail, contactPhone: contactPhone ?? "", travellers: raw("travellers"), note, unitAmount: raw("unitAmount"),
    ...Object.fromEntries(lines.map((l) => [`pt.${l.key}`, String(l.quantity)])),
  };
  return { valid, errors, input, values };
}

export function bookingProblem(result: Exclude<CreateResult, { ok: true }>, input: BookingInput, values: Record<string, string>) {
  if (result.error === "price_changed" && input.lines) {
    return { message: `The prices of this package have changed; the total is now ${formatMoney(result.total)}. Reload the page to see the new prices.`, values };
  }
  if (result.error === "price_changed") {
    return {
      message: `The price has changed. The new total is ${formatMoney(result.total)}. Check it and send the form again to accept it.`,
      values: { ...values, unitAmount: String(result.total / input.quantity) },
    };
  }
  const message = {
    sold_out: "There is not enough availability for that date and quantity.",
    unavailable: "This product is not available right now.",
    not_bookable: "This product is priced on request. Contact our team to book it.",
    date: "Choose one of the departure dates.",
  }[result.error];
  return { message, values };
}
