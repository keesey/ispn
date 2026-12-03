import { sites } from "@ispn/ui";
import type { MetadataRoute } from "next";
import { listRecords, recordPath, recordsByInitial } from "@/lib/records";

/** Rebuilt in the background at most hourly, so changes in the database appear. */
export const revalidate = 3600;

const ORIGIN = sites.phyloregnum.origin;

/** The home page, the index of names and its letter pages, the guide, and every record. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [
    { url: `${ORIGIN}/` },
    { url: `${ORIGIN}/names` },
    { url: `${ORIGIN}/guide` },
    ...(await recordsByInitial())
      .filter(({ records }) => records.length)
      .map(({ letter }) => ({ url: `${ORIGIN}/names/${letter}` })),
    ...(await listRecords()).map((record) => ({ url: `${ORIGIN}${recordPath(record)}` })),
  ];
}
