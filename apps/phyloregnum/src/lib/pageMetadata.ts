import type { Metadata } from "next";
import { sites } from "@ispn/ui";

/**
 * The site's preview image (app/opengraph-image.tsx). Named here because a page that sets its
 * own openGraph or twitter tags replaces the layout's, image included. Record pages leave it out:
 * their own opengraph-image.tsx supplies theirs.
 */
/** The site's description: the layout's default, and the home page's. */
export const DESCRIPTION =
  "RegNum, the registration database for phylogenetic names under the PhyloCode: every clade name established under the International Code of Phylogenetic Nomenclature.";

const PREVIEW_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "RegNum",
  type: "image/png",
};

export interface PageMetadataOptions {
  /** The layout adds " | RegNum". Leave out for the home page. */
  title?: string;
  description?: string;
  /** The page's path: its canonical URL, relative to metadataBase. */
  path: string;
  /** False when the page has its own preview image. */
  siteImage?: boolean;
}

/** Open Graph defaults for the layout: site name and preview image, without a page URL. */
export function siteOpenGraph(): NonNullable<Metadata["openGraph"]> {
  return {
    siteName: sites.phyloregnum.name,
    locale: "en_US",
    type: "website",
    images: [PREVIEW_IMAGE],
  };
}

export function siteTwitter(): NonNullable<Metadata["twitter"]> {
  return { card: "summary_large_image", images: [PREVIEW_IMAGE] };
}

/** Title, description, canonical URL, and Open Graph and Twitter card tags. */
export function pageMetadata({
  title,
  description,
  path,
  siteImage = true,
}: PageMetadataOptions): Metadata {
  const images = siteImage ? { images: [PREVIEW_IMAGE] } : {};
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: { canonical: path },
    openGraph: {
      title: title ?? sites.phyloregnum.fullName,
      ...(description ? { description } : {}),
      url: path,
      siteName: sites.phyloregnum.name,
      locale: "en_US",
      type: "website",
      ...images,
    },
    twitter: {
      card: "summary_large_image",
      title: title ?? sites.phyloregnum.fullName,
      ...(description ? { description } : {}),
      ...images,
    },
  };
}
