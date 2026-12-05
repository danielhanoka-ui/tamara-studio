import type { MetadataRoute } from "next";
import { robotsRules } from "@/features/seo/entries";

// Generated at build time (no request data), so SITE_INDEXING must be available at BUILD (apphosting.yaml).
export default function robots(): MetadataRoute.Robots {
  return robotsRules();
}
