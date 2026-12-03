import { sites } from "@ispn/ui";
import type { MetadataRoute } from "next";
import { listRecords, recordPath } from "@/lib/records";

const ORIGIN = sites.phyloregnum.origin;

/** The home page, the index of names, and every record. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${ORIGIN}/` },
    { url: `${ORIGIN}/names` },
    ...listRecords().map((record) => ({ url: `${ORIGIN}${recordPath(record)}` })),
  ];
}
