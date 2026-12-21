import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { files } from "@/db/schema";
import { PUBLIC_IMAGE, readStored } from "@/lib/storage";
import { isUuid } from "@/lib/validate";

/** Website images uploaded by staff. Any other kind of file (vouchers, passports) is never served here. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [file] = isUuid(id)
    ? await getDb().select().from(files).where(and(eq(files.id, id), eq(files.entityType, PUBLIC_IMAGE)))
    : [];
  const bytes = file && (await readStored(file.storageKey).catch(() => null));
  if (!file || !bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": file.mimeType, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
