// The hosting scheduler calls this every 15 minutes with "Authorization: Bearer <CRON_SECRET>".
// It catches anything a lost webhook missed: payment pages that closed, FPX payments and refunds still waiting.
import { timingSafeEqual } from "node:crypto";
import { checkStalePayments } from "@/lib/payments/service";

export const dynamic = "force-dynamic";

function allowed(header: string | null) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32 || !header) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: Request) {
  if (!allowed(request.headers.get("authorization"))) return Response.json({ error: "Not allowed." }, { status: 401 });
  return Response.json({ checked: await checkStalePayments() });
}
