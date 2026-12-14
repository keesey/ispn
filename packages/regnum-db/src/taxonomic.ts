/** The taxonomic databases and their namespaces, which species specifiers and names link into. */
import { asc, eq } from "drizzle-orm";
import type { Db } from "./client.ts";
import * as t from "./schema.ts";

/** A namespace of a taxonomic database, with what a page needs to show and link its records. */
export interface TaxonomicNamespace {
  /** The database's abbreviation, as taxonomic records name it: "GBIF". */
  database: string;
  /** The database's name: "Global Biodiversity Information Facility". */
  databaseName: string;
  /** The database's home page. */
  databaseUrl: string;
  /** The namespace's name, as taxonomic records name it: "Species". */
  namespace: string;
  /** Makes a record's URL from its identifier, at "%s"; none where records can't be linked. */
  resolver: string | null;
}

/** Every taxonomic namespace, by database and name. */
export function loadTaxonomicNamespaces(db: Db): Promise<TaxonomicNamespace[]> {
  return db
    .select({
      database: t.taxonomicDatabases.abbreviation,
      databaseName: t.taxonomicDatabases.name,
      databaseUrl: t.taxonomicDatabases.url,
      namespace: t.taxonomicNamespaces.name,
      resolver: t.taxonomicNamespaces.resolver,
    })
    .from(t.taxonomicNamespaces)
    .innerJoin(t.taxonomicDatabases, eq(t.taxonomicDatabases.id, t.taxonomicNamespaces.databaseId))
    .orderBy(asc(t.taxonomicDatabases.abbreviation), asc(t.taxonomicNamespaces.name));
}
