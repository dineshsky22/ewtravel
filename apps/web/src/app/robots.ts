import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/mailer";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  if (process.env.ALLOW_INDEXING !== "true") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/api", "/book", "/preview", "/search"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
