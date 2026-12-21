import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { contentItems } from "@/db/schema";
import { requireStaff } from "@/lib/auth/current";
import { toInputMY } from "@/lib/content/dates";
import { CONTENT_KINDS, isContentKind } from "@/lib/content/definitions";
import { isUuid, text } from "@/lib/validate";
import { ContentForm } from "./form";

/** /admin/content/new?kind=banner adds an item; /admin/content/<id> edits one. */
export default async function ContentItemPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff("content.manage");
  const { id } = await params;
  const [item] = isUuid(id) ? await getDb().select().from(contentItems).where(eq(contentItems.id, id)) : [];
  const kind = item?.kind ?? text((await searchParams).kind);
  if ((!item && id !== "new") || !isContentKind(kind)) notFound();
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <Link href="/admin/content" className="text-sm text-sky-800 underline">Back to content</Link>
        <h1 className="mt-2 text-2xl font-semibold">{item ? "Edit" : "Add"} {CONTENT_KINDS[kind].one}</h1>
      </div>
      <ContentForm
        id={item?.id ?? ""}
        kind={kind}
        imageId={item?.imageFileId ?? null}
        initial={{
          titleEn: item?.titleEn ?? "", titleMs: item?.titleMs ?? "", summaryEn: item?.summaryEn ?? "", summaryMs: item?.summaryMs ?? "",
          bodyEn: item?.bodyEn ?? "", bodyMs: item?.bodyMs ?? "", slug: item?.slug ?? "", linkUrl: item?.linkUrl ?? "",
          position: String(item?.position ?? 0), publishAt: toInputMY(item?.publishAt ?? null), expiresAt: toInputMY(item?.expiresAt ?? null), status: item?.status ?? "draft",
        }}
      />
    </div>
  );
}
