import "server-only";
import { isIP } from "node:net";
import { headers } from "next/headers";

export type RequestInfo = { ip: string | null; userAgent: string | null };

/** The client's IP and browser, for sessions and the audit log. */
export async function requestInfo(source?: Headers): Promise<RequestInfo> {
  const h = source ?? (await headers());
  // Behind the hosting proxy the first address in x-forwarded-for is the client.
  // Only trust this header when the app sits behind a proxy that sets it.
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip")?.trim() ?? "";
  const ip = isIP(forwarded) ? forwarded : null;
  const userAgent = h.get("user-agent")?.slice(0, 400) ?? null;
  return { ip, userAgent };
}
