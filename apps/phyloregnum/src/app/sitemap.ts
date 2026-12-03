import { sites } from "@ispn/ui";
import type { MetadataRoute } from "next";
import { listRecords, recordPath, recordsByInitial } from "@/lib/records";

const ORIGIN = sites.phyloregnum.origin;

/** The home page, the index of names and its letter pages, the guide, and every record. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${ORIGIN}/` },
    { url: `${ORIGIN}/names` },
    { url: `${ORIGIN}/guide` },
    ...recordsByInitial()
      .filter(({ records }) => records.length)
      .map(({ letter }) => ({ url: `${ORIGIN}/names/${letter}` })),
    ...listRecords().map((record) => ({ url: `${ORIGIN}${recordPath(record)}` })),
  ];
}
