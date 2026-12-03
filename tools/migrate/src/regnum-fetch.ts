/**
 * Saves every published record from the current RegNum site (phyloregnum.org) as raw HTML, for
 * building the new record pages before FLMNH supplies a database export. Only what the site
 * shows the public: its search listing, and each record's detail (the fragment it shows in a
 * modal).
 *
 * Polite: one request at a time, with a pause between them. Resumable: records already saved
 * are skipped, so an interrupted run can be restarted.
 *
 *   yarn workspace @ispn/migrate regnum:fetch
 *
 * Writes to tools/migrate/.cache/regnum/ (not committed): listing/<page>.html and
 * records/<registration number>.html. Then run regnum:parse.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ORIGIN = "https://www.phyloregnum.org";
const CACHE = path.join(import.meta.dirname, "../.cache/regnum");
const PAUSE_MS = 1000;
const HEADERS = {
  // The site serves listings and records as fragments only to XHR requests.
  "X-Requested-With": "XMLHttpRequest",
  "User-Agent": "ISPN-website-migration (one-time snapshot of published records)",
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: HEADERS });
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
      return await response.text();
    } catch (error) {
      if (attempt >= 3) throw new Error(`${url}: ${String(error)}`, { cause: error });
      console.warn(`  retrying ${url} (${String(error)})`);
      await sleep(PAUSE_MS * 5 * attempt);
    }
  }
}

/** A listing page, from the cache or the site. */
async function listing(page: number): Promise<string> {
  const file = path.join(CACHE, "listing", `${page}.html`);
  if (existsSync(file)) return readFileSync(file, "utf8");
  const html = await get(`${ORIGIN}/search?term=&page=${page}&order=name&dir=up`);
  writeFileSync(file, html);
  await sleep(PAUSE_MS);
  return html;
}

async function main() {
  mkdirSync(path.join(CACHE, "listing"), { recursive: true });
  mkdirSync(path.join(CACHE, "records"), { recursive: true });

  const first = await listing(1);
  const pages = Math.max(1, ...[...first.matchAll(/page=(\d+)/g)].map((m) => Number(m[1])));
  const ids = new Set<string>();
  for (let page = 1; page <= pages; page++) {
    const html = page === 1 ? first : await listing(page);
    for (const match of html.matchAll(/<tr class="data-row[^"]*" id="(\d+)"/g)) ids.add(match[1]!);
    process.stdout.write(`\rListing: page ${page} of ${pages}, ${ids.size} records`);
  }
  console.log();

  let fetched = 0;
  let index = 0;
  for (const id of [...ids].sort((a, b) => Number(a) - Number(b))) {
    index++;
    const file = path.join(CACHE, "records", `${id}.html`);
    if (existsSync(file)) continue;
    writeFileSync(file, await get(`${ORIGIN}/search/${id}`));
    fetched++;
    process.stdout.write(`\rRecords: ${index} of ${ids.size} (${fetched} fetched this run)`);
    await sleep(PAUSE_MS);
  }
  console.log(`\nDone: ${ids.size} records in ${path.relative(process.cwd(), CACHE)}`);
}

await main();
