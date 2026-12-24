"use server";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/app/actions/auth";
import { getDb } from "@/db/client";
import { products, productTranslations, suppliers } from "@/db/schema";
import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/auth/current";
import type { ProductDetails } from "@/lib/bookings/service";
import { isUniqueViolation, readSlug, readStatus } from "@/lib/content/form";
import { parseMoney } from "@/lib/money";
import { requestInfo } from "@/lib/request-info";
import { savePublicImage } from "@/lib/storage";
import { hasErrors, isUuid, text, type FieldErrors } from "@/lib/validate";
import { isCategory, lines, parseDepartures, parseItinerary, parsePriceTypes } from "@/lib/packages";

const TYPES = ["flight", "hotel", "package", "activity", "transport"] as const;
const MODES = ["book_now", "quote", "enquire"] as const;

export async function saveProduct(_prev: FormState, form: FormData): Promise<FormState> {
  const actor = await requireStaff("products.manage");
  const db = getDb();
  const givenId = text(form.get("id"));
  const [existing] = isUuid(givenId) ? await db.select().from(products).where(eq(products.id, givenId)) : [];
  if (givenId && !existing) return { message: "This product no longer exists." };

  const errors: FieldErrors = {};
  const get = (name: string, max: number) => {
    const value = text(form.get(name));
    if (value.length > max) errors[name] = `Use at most ${max} characters.`;
    return value;
  };
  const en = { title: get("titleEn", 150), summary: get("summaryEn", 600), description: get("descriptionEn", 10_000) };
  const ms = { title: get("titleMs", 150), summary: get("summaryMs", 600), description: get("descriptionMs", 10_000) };
  if (!en.title) errors.titleEn = "Fill this in.";
  if (!ms.title && (ms.summary || ms.description)) errors.titleMs = "Add the Bahasa Malaysia title too.";
  const type = TYPES.find((t) => t === form.get("type")) ?? "package";
  const bookingMode = MODES.find((m) => m === form.get("bookingMode")) ?? "book_now";
  const status = readStatus(form);
  const slug = readSlug(form, en.title, errors);
  const priceText = text(form.get("price"));
  const priceFrom = priceText ? parseMoney(priceText) : null;
  if (priceText && priceFrom === null) errors.price = "Enter an amount in RM, for example 1250.00.";
  const supplierText = text(form.get("supplierId"));
  const [supplier] = isUuid(supplierText) ? await db.select().from(suppliers).where(eq(suppliers.id, supplierText)) : [];
  if (supplierText && !supplier) errors.supplierId = "Choose a supplier from the list.";
  const affiliateUrl = text(form.get("affiliateUrl"));
  if (supplier?.connection === "affiliate" && !affiliateUrl) errors.affiliateUrl = "Add the partner's link for this supplier.";
  if (affiliateUrl && (affiliateUrl.length > 1000 || !affiliateUrl.startsWith("https://") || !URL.canParse(affiliateUrl))) errors.affiliateUrl = "Use the full address, starting with https://.";
  if (bookingMode === "book_now" && status === "published" && !affiliateUrl && !priceFrom) errors.price ??= "A product that customers can book needs a price.";
  const featuredPosition = Number.parseInt(text(form.get("featuredPosition")) || "0", 10);
  if (!Number.isInteger(featuredPosition) || featuredPosition < 0 || featuredPosition > 9999) errors.featuredPosition = "Use a number from 0 to 9999.";
  const inclusionsText = get("inclusions", 3000);
  const cancellationPolicy = get("cancellationPolicy", 2000);
  const unit = text(form.get("unit")).slice(0, 20);
  const isFeatured = form.get("isFeatured") === "on";
  const depositText = text(form.get("depositPercent"));
  const depositPercent = depositText ? Number(depositText) : undefined;
  if (depositPercent !== undefined && (!Number.isInteger(depositPercent) || depositPercent < 1 || depositPercent > 99)) errors.depositPercent = "Use a whole number from 1 to 99, or leave it empty.";
  const daysText = text(form.get("balanceDaysBefore")) || "30";
  const balanceDaysBefore = Number(daysText);
  if (!Number.isInteger(balanceDaysBefore) || balanceDaysBefore < 1 || balanceDaysBefore > 365) errors.balanceDaysBefore = "Use a number of days from 1 to 365.";

  // Holiday package fields. Price types replace the single price: the lowest becomes the "from" price.
  const category = text(form.get("category"));
  if (category && !isCategory(category)) errors.category = "Choose a category from the list.";
  const destination = get("destination", 120);
  const tripDaysText = text(form.get("days"));
  const nightsText = text(form.get("nights"));
  const days = tripDaysText ? Number(tripDaysText) : undefined;
  const nights = nightsText ? Number(nightsText) : undefined;
  if (days !== undefined && (!Number.isInteger(days) || days < 1 || days > 60)) errors.days = "Use a number of days from 1 to 60.";
  if (nights !== undefined && (!Number.isInteger(nights) || nights < 0 || nights > 60)) errors.nights = "Use a number of nights from 0 to 60.";
  const itineraryRaw = get("itinerary", 20_000);
  const exclusionsRaw = get("exclusions", 3000);
  const priceTypesRaw = get("priceTypes", 2000);
  const departuresRaw = get("departures", 2000);
  const priceTypes = parsePriceTypes(priceTypesRaw);
  if (priceTypes.error) errors.priceTypes = priceTypes.error;
  const departures = parseDepartures(departuresRaw);
  if (departures.error) errors.departures = departures.error;
  if (type === "package" && status === "published" && bookingMode === "book_now" && !priceFrom && !priceTypes.types.length && !affiliateUrl) errors.priceTypes ??= "A package that customers can book needs a price.";
  if (errors.price === "A product that customers can book needs a price." && priceTypes.types.length) delete errors.price;

  const values: Record<string, string> = {
    category, destination, days: tripDaysText, nights: nightsText, itinerary: itineraryRaw, exclusions: exclusionsRaw, priceTypes: priceTypesRaw, departures: departuresRaw,
    titleEn: en.title, titleMs: ms.title, summaryEn: en.summary, summaryMs: ms.summary, descriptionEn: en.description, descriptionMs: ms.description,
    type, bookingMode, status, slug, price: priceText, supplierId: supplierText, affiliateUrl, featuredPosition: text(form.get("featuredPosition")),
    inclusions: inclusionsText, cancellationPolicy, unit, isFeatured: isFeatured ? "on" : "", depositPercent: depositText, balanceDaysBefore: daysText,
  };
  if (hasErrors(errors)) return { errors, values };

  const id = existing?.id ?? randomUUID();
  const image = await savePublicImage(form.get("image"), id, actor.id);
  if (!image.ok) return { errors: { image: image.error }, values };
  const details: ProductDetails = {
    ...(existing?.details as ProductDetails | undefined),
    unit: unit || undefined, affiliateUrl: affiliateUrl || undefined, cancellationPolicy: cancellationPolicy || undefined,
    inclusions: inclusionsText.split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
    depositPercent, balanceDaysBefore,
    ...(type === "package" ? {
      category: isCategory(category) ? category : undefined, destination: destination || undefined, days, nights,
      itinerary: parseItinerary(itineraryRaw), exclusions: lines(exclusionsRaw), priceTypes: priceTypes.types, departures: departures.dates,
    } : {}),
  };
  const lowest = priceTypes.types.length ? Math.min(...priceTypes.types.map((t) => t.amount)) : null;
  const row = {
    type, bookingMode, status, slug, priceFrom: type === "package" && lowest !== null ? lowest : priceFrom, supplierId: supplier?.id ?? null, details, isFeatured, featuredPosition,
    imageFileId: image.fileId ?? (form.get("removeImage") === "on" ? null : existing?.imageFileId ?? null),
  };
  try {
    await db.transaction(async (tx) => {
      if (existing) await tx.update(products).set(row).where(eq(products.id, id));
      else await tx.insert(products).values({ id, ...row });
      for (const [locale, words] of [["en", en], ["ms", ms]] as const) {
        if (!words.title) {
          await tx.delete(productTranslations).where(and(eq(productTranslations.productId, id), eq(productTranslations.locale, locale)));
          continue;
        }
        const set = { title: words.title, summary: words.summary || null, description: words.description || null };
        await tx.insert(productTranslations).values({ productId: id, locale, ...set })
          .onConflictDoUpdate({ target: [productTranslations.productId, productTranslations.locale], set });
      }
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { errors: { slug: "Another product already uses this page address." }, values };
    throw error;
  }
  await audit({
    actorId: actor.id, action: existing ? "product.updated" : "product.created", entityType: "product", entityId: id,
    before: existing && { status: existing.status, priceFrom: existing.priceFrom }, after: { status, priceFrom, title: en.title }, ip: (await requestInfo()).ip,
  });
  revalidatePath("/", "layout");
  redirect("/admin/products?saved=1");
}
