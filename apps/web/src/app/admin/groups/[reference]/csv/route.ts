import { requireStaff } from "@/lib/auth/current";
import { getGroup, groupCsv } from "@/lib/corporate/groups";

export async function GET(_request: Request, { params }: { params: Promise<{ reference: string }> }) {
  await requireStaff("corporate.manage");
  const g = await getGroup((await params).reference);
  if (!g) return new Response("Not found", { status: 404 });
  return new Response(`\uFEFF${groupCsv(g)}`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="passengers-${g.reference}.csv"`, "Cache-Control": "private, no-store" },
  });
}
