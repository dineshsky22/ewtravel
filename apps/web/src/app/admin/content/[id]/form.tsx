"use client";
import { useActionState } from "react";
import { Field, FormMessage, Select, SubmitButton, TextArea } from "@/components/form";
import { ImageField } from "@/components/image-field";
import { CONTENT_KINDS, type ContentKind } from "@/lib/content/definitions";
import { saveContent } from "../actions";

export function ContentForm({ id, kind, imageId, initial }: { id: string; kind: ContentKind; imageId: string | null; initial: Record<string, string> }) {
  const [state, action] = useActionState(saveContent, undefined);
  const v = state?.values ?? initial;
  const e = state?.errors;
  const shape = CONTENT_KINDS[kind];
  const pair = "grid gap-4 md:grid-cols-2";
  return (
    <form action={action} className="flex flex-col gap-5 rounded-lg border border-slate-200 bg-white p-6" noValidate>
      <FormMessage error={state?.message} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <div className={pair}>
        <Field label={`${shape.title} (English)`} name="titleEn" maxLength={150} required defaultValue={v.titleEn} error={e?.titleEn} />
        <Field label={`${shape.title} (Bahasa Malaysia)`} name="titleMs" maxLength={150} defaultValue={v.titleMs} error={e?.titleMs} hint="Empty shows the English text." />
      </div>
      <div className={pair}>
        <TextArea label={`${shape.summary} (English)`} name="summaryEn" rows={3} maxLength={600} defaultValue={v.summaryEn} error={e?.summaryEn} />
        <TextArea label={`${shape.summary} (Bahasa Malaysia)`} name="summaryMs" rows={3} maxLength={600} defaultValue={v.summaryMs} error={e?.summaryMs} />
      </div>
      {kind === "article" ? (
        <>
          <TextArea label="Article (English)" name="bodyEn" rows={12} defaultValue={v.bodyEn} error={e?.bodyEn} hint="Leave an empty line between paragraphs." />
          <TextArea label="Article (Bahasa Malaysia)" name="bodyMs" rows={12} defaultValue={v.bodyMs} error={e?.bodyMs} />
          <Field label="Page address" name="slug" maxLength={80} defaultValue={v.slug} error={e?.slug} hint="The last part of the link, for example best-time-to-visit-japan. Empty makes one from the title." />
        </>
      ) : null}
      {shape.link ? <Field label="Link (optional)" name="linkUrl" defaultValue={v.linkUrl} error={e?.linkUrl} hint="For example /packages, or an address that starts with https://." /> : null}
      {shape.image ? <ImageField imageId={imageId} error={e?.image} hint={kind === "banner" ? "Wide photo, at least 1600 pixels across." : undefined} /> : null}
      <div className={pair}>
        <Field label="Publish from (optional)" name="publishAt" type="datetime-local" defaultValue={v.publishAt} error={e?.publishAt} hint="Malaysia time." />
        <Field label="Expires (optional)" name="expiresAt" type="datetime-local" defaultValue={v.expiresAt} error={e?.expiresAt} hint="Malaysia time. It disappears by itself." />
        <Field label="Order" name="position" type="number" min="0" max="9999" defaultValue={v.position} error={e?.position} hint="Lower numbers show first." />
        <Select label="Status" name="status" defaultValue={v.status} options={[["draft", "Draft"], ["published", "Published"], ["archived", "Archived"]]} />
      </div>
      <div><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
    </form>
  );
}
