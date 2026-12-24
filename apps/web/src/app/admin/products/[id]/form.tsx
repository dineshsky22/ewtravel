"use client";
import { useActionState } from "react";
import { Field, FormMessage, Select, SubmitButton, TextArea } from "@/components/form";
import { ImageField } from "@/components/image-field";
import { saveProduct } from "../actions";
import { PACKAGE_CATEGORIES } from "@/lib/packages";

export function ProductForm({ id, imageId, suppliers, initial }: {
  id: string; imageId: string | null; suppliers: (readonly [string, string])[]; initial: Record<string, string>;
}) {
  const [state, action] = useActionState(saveProduct, undefined);
  const v = state?.values ?? initial;
  const e = state?.errors;
  const pair = "grid gap-4 md:grid-cols-2";
  return (
    <form action={action} className="flex flex-col gap-5 rounded-lg border border-slate-200 bg-white p-6" noValidate>
      <FormMessage error={state?.message} />
      <input type="hidden" name="id" value={id} />
      <div className={pair}>
        <Field label="Title (English)" name="titleEn" maxLength={150} required defaultValue={v.titleEn} error={e?.titleEn} />
        <Field label="Title (Bahasa Malaysia)" name="titleMs" maxLength={150} defaultValue={v.titleMs} error={e?.titleMs} />
        <TextArea label="Short summary (English)" name="summaryEn" rows={2} maxLength={600} defaultValue={v.summaryEn} error={e?.summaryEn} />
        <TextArea label="Short summary (Bahasa Malaysia)" name="summaryMs" rows={2} maxLength={600} defaultValue={v.summaryMs} error={e?.summaryMs} />
        <TextArea label="Description (English)" name="descriptionEn" rows={6} defaultValue={v.descriptionEn} error={e?.descriptionEn} />
        <TextArea label="Description (Bahasa Malaysia)" name="descriptionMs" rows={6} defaultValue={v.descriptionMs} error={e?.descriptionMs} />
        <Select label="Type" name="type" defaultValue={v.type} options={[["flight", "Flight"], ["hotel", "Hotel"], ["package", "Package"], ["activity", "Activity"], ["transport", "Transport"]]} />
        <Select label="How customers book" name="bookingMode" defaultValue={v.bookingMode} options={[["book_now", "Book now"], ["quote", "Request a quote"], ["enquire", "Enquire"]]} hint="Quote and enquire products are booked by staff." />
        <Field label="Price (RM)" name="price" inputMode="decimal" defaultValue={v.price} error={e?.price} />
        <Select label="Price is per" name="unit" defaultValue={v.unit} options={[["person", "Person"], ["room", "Room"], ["vehicle", "Vehicle"], ["booking", "Booking"]]} />
        <Select label="Supplier" name="supplierId" defaultValue={v.supplierId} error={e?.supplierId} options={[["", "EW Travel (staff confirm by hand)"], ...suppliers]} />
        <Field label="Partner link (affiliate only)" name="affiliateUrl" type="url" defaultValue={v.affiliateUrl} error={e?.affiliateUrl} hint="With a link, customers book on the partner's site." />
      </div>
      <TextArea label="Included, one per line" name="inclusions" rows={4} defaultValue={v.inclusions} error={e?.inclusions} />
      <TextArea label="Cancellation policy" name="cancellationPolicy" rows={3} defaultValue={v.cancellationPolicy} error={e?.cancellationPolicy} />
      <div className={pair}>
        <Field label="Deposit (% of the total)" name="depositPercent" type="number" min="1" max="99" defaultValue={v.depositPercent} error={e?.depositPercent} hint="Empty means customers pay in full." />
        <Field label="Balance due, days before travel" name="balanceDaysBefore" type="number" min="1" max="365" defaultValue={v.balanceDaysBefore} error={e?.balanceDaysBefore} hint="Closer to the date than this, customers pay in full." />
      </div>
      <fieldset className="flex flex-col gap-4 rounded-lg border border-slate-200 p-4">
        <legend className="px-1 font-semibold">Holiday package (packages only)</legend>
        <div className="grid gap-4 md:grid-cols-4">
          <Select label="Category" name="category" defaultValue={v.category} error={e?.category} options={[["", "None"], ...PACKAGE_CATEGORIES]} />
          <Field label="Destination" name="destination" maxLength={120} defaultValue={v.destination} error={e?.destination} />
          <Field label="Days" name="days" type="number" min="1" max="60" defaultValue={v.days} error={e?.days} />
          <Field label="Nights" name="nights" type="number" min="0" max="60" defaultValue={v.nights} error={e?.nights} />
        </div>
        <TextArea label="Day-by-day itinerary" name="itinerary" rows={8} defaultValue={v.itinerary} error={e?.itinerary}
          hint="Leave an empty line between days. The first line of each day is its title, for example: Day 1: Arrive in Bali." />
        <TextArea label="Not included, one per line" name="exclusions" rows={3} defaultValue={v.exclusions} error={e?.exclusions} />
        <div className={pair}>
          <TextArea label="Price types" name="priceTypes" rows={4} defaultValue={v.priceTypes} error={e?.priceTypes}
            hint='One per line, per person: "Adult, twin sharing | 2490.00". Replaces the single price; the lowest is shown as "from".' />
          <TextArea label="Departure dates" name="departures" rows={4} defaultValue={v.departures} error={e?.departures} hint="One per line, for example 2027-03-15. Empty means any date." />
        </div>
      </fieldset>
      <ImageField imageId={imageId} error={e?.image} />
      <div className={pair}>
        <Field label="Page address" name="slug" maxLength={80} defaultValue={v.slug} error={e?.slug} hint="Empty makes one from the title." />
        <Select label="Status" name="status" defaultValue={v.status} options={[["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]]} />
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" name="isFeatured" key={v.isFeatured} defaultChecked={v.isFeatured === "on"} /> Show in Featured on the homepage</label>
        <Field label="Order in Featured" name="featuredPosition" type="number" min="0" max="9999" defaultValue={v.featuredPosition} error={e?.featuredPosition} />
      </div>
      <div><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
    </form>
  );
}
