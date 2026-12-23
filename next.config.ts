import type { NextConfig } from "next";
// Node loads this file itself (type stripping), so a local import names its file in full.
import { headerTargetFrom, SECURITY_HEADERS_SOURCE, securityHeaders } from "./src/lib/security/headers.ts";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // No "X-Powered-By: Next.js" (docs/PLAN.md, Phase 8a).
  poweredByHeader: false,
  experimental: {
    // The booking form is the only Server Action; its fields come to a few kilobytes (docs/PLAN.md, Phase 8b).
    serverActions: { bodySizeLimit: "16kb" },
  },
  // Security headers and the CSP on every response, for this build's target (local, preview or production).
  async headers() {
    return [{ source: SECURITY_HEADERS_SOURCE, headers: [...securityHeaders(headerTargetFrom(process.env))] }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
