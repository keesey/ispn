/**
 * The old RegNum's links that name a record in a taxonomic database (NCBI Taxonomy and TreeBASE
 * IDs; Tropicos, PBDB and ZooBank URLs), as taxonomic records. The same rules as the migration
 * that seeded the databases (packages/regnum-db/migrations/0011_seed_taxonomic_databases.sql),
 * so a reimport (tools/migrate) links what that migration linked, and pages can leave out the old
 * links that records now stand for. uBio is gone and is left out, as are links to
 * publications, sequences and specimens. Where two name one namespace, the first.
 */
import type { ExternalLink, TaxonomicRecord } from "./model.ts";

/** The taxonomic record an old link names, if it names one. */
export function linkedRecord(link: ExternalLink): TaxonomicRecord | undefined {
  const url = link.url ?? "";
  const ncbi =
    link.source === "ncbi" && !url.includes("/nuccore/")
      ? /^(?:NCBI:txid)?(\d+)$/.exec(link.id ?? "")?.[1]
      : undefined;
  if (ncbi) return { database: "NCBI", namespace: "Taxonomy", id: ncbi };
  const tropicos = /^https?:\/\/(?:www\.)?tropicos\.org\/name\/(\d+)/.exec(url)?.[1];
  if (tropicos) return { database: "Tropicos", namespace: "Names", id: tropicos };
  const pbdb = /^https?:\/\/paleobiodb\.org\/.*[?&]taxon_no=(\d+)/.exec(url)?.[1];
  if (pbdb) return { database: "PBDB", namespace: "Taxa", id: pbdb };
  const zoobank = /^urn:lsid:zoobank\.org:act:(.+)$/.exec(url)?.[1];
  if (zoobank) {
    return { database: "ZooBank", namespace: "Nomenclatural Acts", id: zoobank.replace(/–/g, "-") };
  }
  if (link.source === "treebase" && link.id) {
    return { database: "TreeBASE", namespace: "Taxa", id: link.id };
  }
  return undefined;
}

/** A species' taxonomic records from its old links: none if there are none. */
export function recordsFromLinks(links: ExternalLink[]): TaxonomicRecord[] | undefined {
  const records = new Map<string, TaxonomicRecord>();
  for (const link of links) {
    const r = linkedRecord(link);
    const key = `${r?.database}/${r?.namespace}`;
    if (r && !records.has(key)) records.set(key, r);
  }
  return records.size ? [...records.values()] : undefined;
}
