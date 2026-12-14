import { db, loadTaxonomicNamespaces, type TaxonomicNamespace } from "@ispn/regnum-db";
import type { TaxonomicRecord } from "@ispn/regnum-schema";

/**
 * Records in taxonomic databases (GBIF, NCBI Taxonomy, …) that species specifiers and clade names
 * are, as pages link them: through each namespace's resolver. The namespaces are loaded once and
 * kept for a minute, like the records (records.ts).
 */

export interface LinkedRecord {
  /** The database's abbreviation, as the badge shows it: "GBIF". */
  label: string;
  /** What the record is, in full: "Global Biodiversity Information Facility, Species 2433451". */
  description: string;
  /** The record's page, where the namespace has a resolver. */
  href?: string;
}

const TTL = 60_000;
let cache: { at: number; loaded: Promise<Map<string, TaxonomicNamespace>> } | undefined;

const key = (database: string, namespace: string) => `${database}\u0000${namespace}`;

function namespaces(): Promise<Map<string, TaxonomicNamespace>> {
  if (!cache || Date.now() - cache.at > TTL) {
    const entry = {
      at: Date.now(),
      loaded: loadTaxonomicNamespaces(db()).then(
        (rows) => new Map(rows.map((n) => [key(n.database, n.namespace), n])),
      ),
    };
    // Don't keep a failed load: the next request tries again.
    entry.loaded.catch(() => {
      if (cache === entry) cache = undefined;
    });
    cache = entry;
  }
  return cache.loaded;
}

/** Taxonomic records as links, in the order given. */
export async function linkRecords(records: TaxonomicRecord[] | undefined): Promise<LinkedRecord[]> {
  if (!records?.length) return [];
  const byKey = await namespaces();
  return records.map((record) => {
    const namespace = byKey.get(key(record.database, record.namespace));
    const resolver = namespace?.resolver;
    return {
      label: record.database,
      description: `${namespace?.databaseName ?? record.database}, ${record.namespace} ${record.id}`,
      ...(resolver ? { href: resolver.replace("%s", encodeURIComponent(record.id)) } : {}),
    };
  });
}

/** Every taxonomic namespace, by database and name: for the form's choice of database. */
export async function listTaxonomicNamespaces(): Promise<TaxonomicNamespace[]> {
  return [...(await namespaces()).values()];
}
