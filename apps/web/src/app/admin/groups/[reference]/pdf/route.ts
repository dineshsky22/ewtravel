import { requireStaff } from "@/lib/auth/current";
import { getGroup, groupPdf } from "@/lib/corporate/groups";

export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  await requireStaff("corporate.manage");
  const g = await getGroup((await params).reference);
  if (!g) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await groupPdf(g)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="group-${g.reference}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
