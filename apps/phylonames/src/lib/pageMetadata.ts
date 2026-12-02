import type { Metadata } from "next";
import { sites } from "@ispn/ui";

const SITE_NAME = sites.phylonames.fullName;

/**
 * The preview image from app/opengraph-image.tsx. Named here because a page that sets its own
 * openGraph or twitter tags replaces the layout's, image included.
 */
const PREVIEW_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: SITE_NAME,
  type: "image/png",
};

export interface PageMetadataOptions {
  /** The page's title; the layout adds " | ISPN". Leave out for the home page. */
  title?: string;
  description?: string;
  /** The page's path, e.g. "/about": its canonical URL (relative to metadataBase). */
  path: string;
  /** "article" for news articles; otherwise a website page. */
  type?: "website" | "article";
  /** ISO date, for articles. */
  publishedTime?: string;
}

/**
 * Title, description, canonical URL, and Open Graph and Twitter card tags for a page, so every
 * page describes itself the same way.
 */
export function pageMetadata({
  title,
  description,
  path,
  type = "website",
  publishedTime,
}: PageMetadataOptions): Metadata {
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: { canonical: path },
    openGraph: {
      title: title ?? SITE_NAME,
      ...(description ? { description } : {}),
      url: path,
      siteName: SITE_NAME,
      images: [PREVIEW_IMAGE],
      locale: "en_US",
      ...(type === "article"
        ? { type: "article", ...(publishedTime ? { publishedTime } : {}) }
        : { type: "website" }),
    },
    twitter: {
      card: "summary_large_image",
      title: title ?? SITE_NAME,
      images: [PREVIEW_IMAGE],
      ...(description ? { description } : {}),
    },
  };
}
