import type { MetadataRoute } from "next";
import { absolute } from "@/lib/structuredData";

/** /robots.txt: everything may be crawled; the sitemap lists the pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: absolute("/sitemap.xml"),
  };
}
