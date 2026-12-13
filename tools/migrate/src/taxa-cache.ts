/**
 * Taxonomic databases' answers for regnum:taxa, kept in .cache/regnum-taxa, so a rerun asks only
 * about names it hasn't asked about.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type Fetcher, fetchFromService } from "@ispn/taxa";

const CACHE = path.resolve(import.meta.dirname, "../../../.cache/regnum-taxa");

/** Requests each source has sent (not answered from the cache). */
export const sent = new Map<string, number>();

export const cachedFetch: Fetcher = async (source, url, options = {}) => {
  const key = createHash("sha256")
    .update(url + (options.body === undefined ? "" : JSON.stringify(options.body)))
    .digest("hex");
  const file = path.join(CACHE, source, `${key}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  sent.set(source, (sent.get(source) ?? 0) + 1);
  const value = await fetchFromService(source, url, options);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(value));
  return value;
};
