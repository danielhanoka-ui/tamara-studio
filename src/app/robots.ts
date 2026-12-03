import type { MetadataRoute } from "next";
import { robotsRules } from "@/features/seo/entries";

export default function robots(): MetadataRoute.Robots {
  return robotsRules();
}
