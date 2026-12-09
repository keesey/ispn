/**
 * Looks up the email addresses of unclaimed old RegNum accounts in ORCID's public registry, and
 * writes the ORCID records that list them, for an administrator to check and link at
 * /review/accounts:
 *
 *   yarn workspace @ispn/migrate regnum:orcid-match <out.csv> [--all]
 *
 * Only accounts that submitted something, unless --all. Reads the database (DATABASE_URL, as
 * regnum:import) and changes nothing. The CSV holds private addresses: write it outside the
 * repository, and delete it when done.
 *
 * What it can find: only addresses that people have made public on their ORCID records, which
 * most don't. ORCID's search is exact and case-sensitive, and the old addresses were lowercased
 * on import, so "J.Smith@Example.org" on ORCID won't be found. A match is a lead, not proof: an
 * old address may have been shared (a lab's) or since reassigned. Check that the names agree.
 * People can also claim a match themselves: the account page offers it when their ORCID record
 * lists the address, verified.
 */
import { writeFileSync } from "node:fs";
import { createDb, loadLegacyAccounts } from "@ispn/regnum-db";
import "./regnum-source.ts"; // loads apps/phyloregnum/.env.local for DATABASE_URL

/** The production registry, always: the site's .env.local may point sign-in at the sandbox. */
const API = "https://pub.orcid.org/v3.0";
/** Well under the public API's limit (24 requests a second). */
const PAUSE_MS = 250;

interface SearchResult {
  "num-found": number;
  "expanded-result":
    | {
        "orcid-id": string;
        "given-names": string | null;
        "family-names": string | null;
        "credit-name": string | null;
        "institution-name": string[];
      }[]
    | null;
}

interface Emails {
  email: { email: string; verified?: boolean }[];
}

const pause = () => new Promise((resolve) => setTimeout(resolve, PAUSE_MS));

async function get<T>(path: string): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`${API}${path}`, {
      headers: { Accept: "application/json", "User-Agent": "ISPN RegNum account matching" },
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return (await response.json()) as T;
    if ((response.status === 429 || response.status >= 500) && attempt < 4) {
      await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
      continue;
    }
    throw new Error(`ORCID ${path}: ${response.status} ${await response.text()}`);
  }
}

/** For comparing names: lowercase, without accents. */
const fold = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** For comparing names, also ignoring how parts are joined: "Sánchez-Fenollosa", "Sanchez Fenollosa". */
const foldName = (s: string | null | undefined) =>
  fold(s)
    .replace(/[\s\p{Pd}.'’]+/gu, " ")
    .trim();

/** Whether the old family name is the record's, or ends its credit name (the name it shows). */
function familyAgrees(family: string | null, recordFamily: string | null, credit: string | null) {
  const name = foldName(family);
  if (!name) return false;
  const shown = foldName(credit);
  return foldName(recordFamily) === name || shown === name || shown.endsWith(` ${name}`);
}

const csv = (values: (string | number)[]) =>
  values
    .map((v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v))
    .join(",");

async function main() {
  const [out, ...flags] = process.argv.slice(2);
  if (!out || out.startsWith("--")) {
    console.error("Usage: regnum:orcid-match <out.csv> [--all]");
    process.exit(1);
  }
  const db = createDb();
  const accounts = (await loadLegacyAccounts(db)).filter(
    (a) => a.email && !a.claimedBy && (flags.includes("--all") || a.registrations > 0),
  );
  await db.$client.end();
  console.log(`Looking up ${accounts.length} unclaimed old accounts in ORCID.`);

  const rows: (string | number)[][] = [
    [
      "account",
      "old name",
      "old email",
      "registrations",
      "orcid",
      "orcid name",
      "orcid institutions",
      "email verified",
      "family names agree",
      "records with this email",
    ],
  ];
  let matched = 0;
  let done = 0;
  for (const account of accounts) {
    const email = account.email!;
    const query = `email:"${email.replace(/["\\]/g, "\\$&")}"`;
    const found = await get<SearchResult>(
      `/expanded-search/?q=${encodeURIComponent(query)}&rows=10`,
    );
    await pause();
    const results = found["expanded-result"] ?? [];
    if (results.length) matched++;
    for (const r of results) {
      const { email: listed } = await get<Emails>(`/${r["orcid-id"]}/email`);
      await pause();
      const verified = listed.some((e) => fold(e.email) === email && e.verified === true);
      const orcidName =
        r["credit-name"] ?? [r["given-names"], r["family-names"]].filter(Boolean).join(" ");
      rows.push([
        account.id,
        [account.given, account.family].filter(Boolean).join(" "),
        email,
        account.registrations,
        r["orcid-id"],
        orcidName,
        r["institution-name"].join("; "),
        verified ? "yes" : "no",
        familyAgrees(account.family, r["family-names"], r["credit-name"]) ? "yes" : "no",
        results.length,
      ]);
    }
    done++;
    process.stdout.write(`\r${done} of ${accounts.length} looked up, ${matched} found`);
  }
  writeFileSync(out, rows.map(csv).join("\n") + "\n");
  console.log(`\nWrote ${rows.length - 1} candidates for ${matched} accounts to ${out}.`);
}

await main();
