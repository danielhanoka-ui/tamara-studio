import type { Metadata } from "next";
import { site } from "@/core/site";
import { NOINDEX, pageRobots } from "./indexing";

/** Default share image: the backdrop without text (Hebrew text in generated images is not reliable). */
export const DEFAULT_OG_IMAGE = { path: "/og/default.png", width: 1200, height: 630 } as const;

export type ShareImage = string | { url: string; width?: number; height?: number; alt?: string };

export type PageMetadataInput = {
  /** Page title. The root layout appends " · <site name>"; pass `{ absolute }` (home page) to avoid that. */
  title: string | { absolute: string };
  description: string;
  /** Path on this site, e.g. `/p/round-epoxy-tray`. Becomes the canonical URL and `og:url`. */
  path: string;
  /** Share image: an absolute URL, a site path, or `{ url, width, height, alt }`. Defaults to the site image. */
  image?: ShareImage;
  /** `noindex, nofollow` for personal or draft pages. Every page is noindex anyway while SITE_INDEXING is off. */
  noindex?: boolean;
  /** Open Graph type. Products use "website" too: `og:type=product` needs extra price tags. */
  type?: "website" | "article";
};

/** `title`, `description`, canonical, Open Graph and Twitter card in one call, for any page's `metadata` export. */
export function pageMetadata({ title, description, path, image, noindex, type = "website" }: PageMetadataInput): Metadata {
  const shareTitle = typeof title === "string" ? `${title} · ${site.name}` : title.absolute;
  const img: Exclude<ShareImage, string> =
    typeof image === "string" ? { url: image } : (image ?? { url: DEFAULT_OG_IMAGE.path, width: DEFAULT_OG_IMAGE.width, height: DEFAULT_OG_IMAGE.height });
  const images = [{ url: img.url, ...(img.width ? { width: img.width } : {}), ...(img.height ? { height: img.height } : {}), ...(img.alt ? { alt: img.alt } : {}) }];
  return {
    title,
    description,
    alternates: { canonical: path },
    // While SITE_INDEXING is off every page is noindex, whatever `noindex` says (src/features/seo/indexing.ts).
    ...withRobots(pageRobots(noindex ? NOINDEX : undefined)),
    openGraph: { type, locale: "he_IL", siteName: site.name, title: shareTitle, description, url: path, images },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: images.map((i) => i.url) },
  };
}

function withRobots(robots: Metadata["robots"]): Pick<Metadata, "robots"> {
  return robots ? { robots } : {};
}
