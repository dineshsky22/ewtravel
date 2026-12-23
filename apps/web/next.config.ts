import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Staff upload images of up to 5 MB, and corporate requests carry up to 20 MB of documents.
  experimental: { serverActions: { bodySizeLimit: "21mb" } },
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default config;
