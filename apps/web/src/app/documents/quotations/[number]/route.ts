import { getCurrentUser } from "@/lib/auth/current";
import { canSeeQuotation, getQuotation, quotationPdf } from "@/lib/corporate/quotations";

/** A quotation version as PDF: for staff with corporate.manage, and for the organisation's people (sent versions only). */
export async function GET(request: Request, { params }: { params: Promise<{ number: string }> }) {
  const user = await getCurrentUser();
  const q = user ? await getQuotation((await params).number) : null;
  if (!user || !q || !(await canSeeQuotation(user, q))) return new Response("Not found", { status: 404 });
  const wanted = Number(new URL(request.url).searchParams.get("v") ?? q.latestVersion);
  const version = q.versions.find((v) => v.version === wanted && (user.kind === "staff" || v.sentAt));
  if (!version) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await quotationPdf(user.kind === "staff" ? q : { ...q, versions: q.versions.filter((v) => v.sentAt) }, version)), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="quotation-${q.number}-v${version.version}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
