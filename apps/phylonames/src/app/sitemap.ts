import type { MetadataRoute } from "next";
import { codeHref, migratedPages } from "@/lib/code";
import { listNews } from "@/lib/news";
import { absolute } from "@/lib/structuredData";

/**
 * /sitemap.xml: every page of the site, from the same content as the pages, so it stays
 * complete as pages are added. Redirects and the Chapter I forwarding page are left out.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: MetadataRoute.Sitemap = [
    { url: absolute("/"), changeFrequency: "weekly", priority: 1 },
    { url: absolute("/code"), changeFrequency: "yearly", priority: 0.9 },
    { url: absolute("/about"), changeFrequency: "monthly", priority: 0.8 },
    { url: absolute("/membership"), changeFrequency: "yearly", priority: 0.7 },
    { url: absolute("/news"), changeFrequency: "weekly", priority: 0.7 },
    { url: absolute("/literature"), changeFrequency: "monthly", priority: 0.7 },
    { url: absolute("/events"), changeFrequency: "yearly", priority: 0.5 },
    { url: absolute("/documents"), changeFrequency: "yearly", priority: 0.5 },
  ];
  const code: MetadataRoute.Sitemap = migratedPages().map(({ entry }) => ({
    url: absolute(codeHref(entry.path)),
    changeFrequency: "yearly",
    priority: 0.8,
  }));
  const news: MetadataRoute.Sitemap = listNews()
    .filter((item) => item.html)
    .map((item) => ({
      url: absolute(`/news/${item.id}`),
      lastModified: item.date,
      changeFrequency: "never",
      priority: 0.4,
    }));
  return [...pages, ...code, ...news];
}
