"use server";

import { choose, REALMS, serviceFetcher, SOURCES, type Candidate, type Choice } from "@ispn/taxa";
import { requireSubmitter } from "@/lib/submitter";
import { listTaxonomicNamespaces } from "@/lib/taxonomic";

/**
 * The form's "Find": looks a species or clade name up in the taxonomic databases RegNum links to,
 * and says which record in each is the one, by the rules regnum:taxa links by (@ispn/taxa).
 */

export interface TaxonQuery {
  /** As databases spell it: "Odobenus rosmarus", "Odobenidae". */
  name: string;
  /** The rank-based code it is governed by, to tell homonyms in other kingdoms apart. */
  code?: string;
  /** A species' authors, or a preexisting name's, without the year. */
  authors?: string;
  year?: string;
  /** Whether a species' authority is in parentheses (it is in another genus now). */
  parenthetical?: boolean;
}

/** The query, if the form sent one: strings of reasonable length, and a name. */
function readQuery(input: unknown): TaxonQuery | undefined {
  if (typeof input !== "object" || input === null) return undefined;
  const { name, code, authors, year, parenthetical } = input as Record<string, unknown>;
  const text = (value: unknown, max: number) =>
    typeof value === "string" && value.length <= max ? value.trim() || undefined : undefined;
  const query = {
    name: text(name, 200),
    code: text(code, 20),
    authors: text(authors, 500),
    year: text(year, 20),
    parenthetical: typeof parenthetical === "boolean" ? parenthetical : undefined,
  };
  return query.name ? { ...query, name: query.name } : undefined;
}

export type Found =
  | { database: string; namespace: string; choice?: Choice }
  | { database: string; namespace: string; error: true };

// A form doesn't wait as long as a script would; nor retry as often.
const fetcher = serviceFetcher({ attempts: 2, timeoutMs: 10_000, maxTimeoutMs: 15_000 });

const DAY = 24 * 60 * 60 * 1000;
const LIMIT = 1000;
/** Answers by service and name, kept a day, so trying a name again doesn't ask again. */
const answers = new Map<string, { at: number; candidates: Promise<Candidate[]> }>();

function lookup(source: (typeof SOURCES)[number], query: TaxonQuery): Promise<Candidate[]> {
  const realm = query.code ? REALMS[query.code] : undefined;
  const key = `${source.database}\u0000${query.name}\u0000${realm ?? ""}`;
  const kept = answers.get(key);
  if (kept && Date.now() - kept.at < DAY) return kept.candidates;
  const candidates = source.lookup({ name: query.name, realm }, fetcher);
  // Don't keep a failure: the next try asks again.
  candidates.catch(() => answers.delete(key));
  if (answers.size >= LIMIT) answers.delete(answers.keys().next().value!);
  answers.set(key, { at: Date.now(), candidates });
  return candidates;
}

export async function findTaxonomicRecords(input: unknown): Promise<Found[]> {
  await requireSubmitter("/submit");
  const query = readQuery(input);
  if (!query) return [];
  const namespaces = new Set(
    (await listTaxonomicNamespaces()).map((n) => `${n.database}\u0000${n.namespace}`),
  );
  const sources = SOURCES.filter((s) => namespaces.has(`${s.database}\u0000${s.namespace}`));
  const subject = {
    name: query.name,
    realm: query.code ? REALMS[query.code] : undefined,
    authors: query.authors,
    year: query.year?.match(/\d{4}/)?.[0],
    parenthetical: query.parenthetical,
  };
  return Promise.all(
    sources.map(async (source): Promise<Found> => {
      const { database, namespace } = source;
      try {
        const candidates = await lookup(source, query);
        return { database, namespace, choice: choose(subject, candidates) };
      } catch (error) {
        console.error(`Taxonomic lookup in ${database}:`, error);
        return { database, namespace, error: true };
      }
    }),
  );
}
