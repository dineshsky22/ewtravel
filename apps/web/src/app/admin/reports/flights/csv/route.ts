import { getCurrentUser } from "@/lib/auth/current";
import { flightCsv, reportRange } from "@/lib/reports";
import { todayMY } from "@/lib/search";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user?.permissions.has("reports.read")) return new Response("Not found", { status: 404 });
  const { from, to } = reportRange(Object.fromEntries(new URL(request.url).searchParams), todayMY());
  return new Response(await flightCsv(from, to), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="flight-sales-${from}-to-${to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
