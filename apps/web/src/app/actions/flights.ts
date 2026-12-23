"use server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current";
import { getFlightProvider, toFlightSearch } from "@/lib/flights";
import { createFlightBooking, readCheckoutForm } from "@/lib/flights/booking";
import { formatMoney } from "@/lib/money";
import { checkPromotion, describePromotion } from "@/lib/promotions";
import { requestInfo } from "@/lib/request-info";
import { checkSearch, describeSearch, todayMY } from "@/lib/search";
import { audit } from "@/lib/audit";
import { sendMail, siteUrl } from "@/lib/mailer";
import { checkEmail, checkName, hasErrors, text } from "@/lib/validate";
import type { FormState } from "./auth";

function searchFrom(form: FormData) {
  return checkSearch("flights", Object.fromEntries([...form.entries()].filter(([k]) => k.startsWith("s.")).map(([k, v]) => [k.slice(2), String(v)])));
}

/** Saves the flight booking and sends the customer to it to pay. */
export async function bookFlight(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return { message: "You were signed out. Log in and try again." };
  if (user.kind !== "customer") return { message: "Staff send fares to customers from the fare page instead." };
  const { values: search, errors: searchErrors } = searchFrom(form);
  const provider = getFlightProvider();
  const offer = provider && !hasErrors(searchErrors) ? await provider.getOffer(toFlightSearch(search), text(form.get("offer"))) : null;
  const fare = offer?.fares.find((f) => f.code === text(form.get("fare")));
  if (!provider || !offer || !fare) return { message: "This fare is no longer available. Go back to the flights and choose again." };

  const { valid, errors, input, values } = readCheckoutForm(form, offer, fare, provider.extras(offer, fare));
  if (!valid) return { message: "Something is missing. Reload the page and try again.", values };
  if (hasErrors(errors)) return { errors, values, message: "Some details need fixing. They are marked below." };
  const result = await createFlightBooking(input, user, await requestInfo());
  if (result.ok) redirect(`/account/bookings/${result.reference}?new=1`);
  if (result.error === "price_changed") {
    return {
      message: `The airline changed the price. The fare is now ${formatMoney(result.total)} for everyone. Check the new total and book again to accept it.`,
      values: { ...values, seen: String(result.total) },
    };
  }
  if (result.error === "promotion") return { errors: { promotionCode: result.message }, values };
  return { message: "This fare is no longer available. Go back to the flights and choose again.", values };
}

export type PromotionPreview = { ok: true; discount: number; label: string } | { ok: false; error: string };

/** Shows what a code takes off before booking. The booking checks it again. */
export async function previewPromotion(code: string, subtotal: number): Promise<PromotionPreview> {
  if (!(await getCurrentUser())) return { ok: false, error: "You were signed out. Log in and try again." };
  if (!Number.isSafeInteger(subtotal) || subtotal < 0) return { ok: false, error: "Reload the page and try again." };
  const check = await checkPromotion(code.slice(0, 40), "flight", subtotal, todayMY());
  return check.ok ? { ok: true, discount: check.discount, label: `${check.promotion.code}: ${describePromotion(check.promotion)}` } : check;
}


/** Staff email a fare to a customer, who books it from the link. The link carries the search, not a price promise. */
export async function sendFlightQuote(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user?.permissions.has("bookings.manage")) return { message: "You cannot send fares to customers." };
  const errors: Record<string, string> = {};
  const name = checkName(form.get("name"), errors, "name");
  const email = checkEmail(form.get("email"), errors, "email");
  const note = text(form.get("note"));
  if (note.length > 1000) errors.note = "Use at most 1000 characters.";
  const link = text(form.get("link"));
  const values = { name, email, note };
  if (!link.startsWith("/flights/fare?")) return { message: "Reload the page and try again.", values };
  if (hasErrors(errors)) return { errors, values };

  const params = new URL(link, "http://x").searchParams;
  const { values: search, errors: searchErrors } = checkSearch("flights", Object.fromEntries(params));
  const provider = getFlightProvider();
  const offer = provider && !hasErrors(searchErrors) ? await provider.getOffer(toFlightSearch(search), params.get("offer") ?? "") : null;
  const fare = offer?.fares.find((f) => f.code === params.get("fare"));
  if (!offer || !fare) return { message: "This fare is no longer available. Search again.", values };

  await sendMail({
    to: email,
    subject: `Your flight quote: ${describeSearch("flights", search).split(", ").slice(0, 2).join(", ")}`,
    text: [
      `Hello ${name},`,
      "",
      `${user.fullName} from EW Travel found this flight for you:`,
      "",
      `${offer.owner.name}, ${fare.name}`,
      describeSearch("flights", search),
      ...offer.slices.flatMap((s) => s.segments.map((g) => `${g.flightNumber}  ${g.from} ${g.departLocal.replace("T", " ")}  →  ${g.to} ${g.arriveLocal.replace("T", " ")}`)),
      `Total for all travellers: ${formatMoney(fare.total, fare.currency)}, taxes included.`,
      ...(note ? ["", note] : []),
      "",
      `Book it here: ${siteUrl()}${link}`,
      "",
      "Airline prices change often. The price is checked again when you book, and you see any change before paying.",
    ].join("\n"),
  });
  await audit({ actorId: user.id, action: "flight.quote_sent", entityType: "user", entityId: user.id, after: { to: email, offer: offer.id, fare: fare.code, total: fare.total }, ip: (await requestInfo()).ip });
  return { success: `Sent to ${email}.` };
}
