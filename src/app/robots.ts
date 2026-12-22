import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env/public-env";
import { robotsRules } from "@/lib/seo/crawl";

/** /robots.txt: crawlers welcome on the live site only (docs/PLAN.md, Phase 7). Built once, at build time. */
export default function robots(): MetadataRoute.Robots {
  return robotsRules(process.env.VERCEL_ENV === "production", publicEnv.NEXT_PUBLIC_SITE_URL);
}
