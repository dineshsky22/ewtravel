import { requireStaff } from "@/lib/auth/current";
import { getEnquiryDocument } from "@/lib/corporate/service";
import { readStored } from "@/lib/storage";

/** Documents sent with a corporate request. Staff only, and always downloaded rather than opened in the page. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireStaff("enquiries.manage");
  const file = await getEnquiryDocument((await params).id);
  const bytes = file && (await readStored(file.storageKey).catch(() => null));
  if (!file || !bytes) return new Response("Not found", { status: 404 });
  const ascii = file.originalName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
