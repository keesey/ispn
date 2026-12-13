"use client";

import type { TaxonomicNamespace } from "@ispn/regnum-db";
import type { TaxonomicRecord } from "@ispn/regnum-schema";
import { css } from "@ispn/ui/css";
import { createContext, useContext, type ReactNode } from "react";
import { fieldStyles, ListEditor, SelectField, TextField } from "./fields";

/**
 * The records in taxonomic databases (GBIF, NCBI Taxonomy, …) that a species specifier or the
 * clade name is: a database's namespace and the record's identifier there, at most one in each
 * namespace. Pasting a record's URL fills in both.
 */

const NamespacesContext = createContext<readonly TaxonomicNamespace[]>([]);

/** The taxonomic namespaces the form offers, loaded by the page. */
export function TaxonomicNamespaces({
  namespaces,
  children,
}: {
  namespaces: readonly TaxonomicNamespace[];
  children: ReactNode;
}) {
  return <NamespacesContext.Provider value={namespaces}>{children}</NamespacesContext.Provider>;
}

const keyOf = (r: { database: string; namespace: string }) => `${r.database}/${r.namespace}`;
const labelOf = (n: TaxonomicNamespace) => `${n.database} ${n.namespace}`;

/** A resolver as a pattern for its URLs, with or without "www." and either scheme. */
function resolverPattern(resolver: string): RegExp {
  const [before, after] = resolver.split("%s") as [string, string?];
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const prefix = escape(before.replace(/^https?:\/\/(www\.)?/, ""));
  return new RegExp(`^https?://(?:www\\.)?${prefix}([^/?#&]+)${escape(after ?? "")}`, "i");
}

/** The record a URL is the page of, if it is one a resolver makes. */
function recordOfUrl(
  url: string,
  namespaces: readonly TaxonomicNamespace[],
): TaxonomicRecord | undefined {
  for (const n of namespaces) {
    const id = n.resolver && resolverPattern(n.resolver).exec(url.trim())?.[1];
    if (id) return { database: n.database, namespace: n.namespace, id: decodeURIComponent(id) };
  }
  return undefined;
}

const styles = {
  fieldset: css({ gridColumn: { md: "span 6" }, minWidth: "0" }),
  legend: css({ fontSize: "sm", fontWeight: "600", color: "heading", marginBottom: "1" }),
  open: css({ gridColumn: { md: "span 1" }, alignSelf: "end", paddingBottom: "2", fontSize: "sm" }),
};

export function TaxonomicRecordsEditor({
  records = [],
  onChange,
  what,
}: {
  records: TaxonomicRecord[] | undefined;
  onChange: (records: TaxonomicRecord[] | undefined) => void;
  /** What the records are of, for the hint: "species", "clade". */
  what: string;
}) {
  const namespaces = useContext(NamespacesContext);
  if (!namespaces.length) return null;
  const byKey = new Map(namespaces.map((n) => [keyOf(n), n]));
  const unused = namespaces.filter((n) => !records.some((r) => keyOf(r) === keyOf(n)));
  const change = (next: TaxonomicRecord[]) => onChange(next.length ? next : undefined);
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Records in taxonomic databases</legend>
      <p className={fieldStyles.hint}>
        Optional: the {what}’s record in any of these databases, one in each. Paste the record’s URL
        to fill in both fields.
      </p>
      <ListEditor<TaxonomicRecord>
        items={records}
        onChange={(next) => {
          // A record added once every namespace has one has nowhere to go.
          if (next.length > records.length && !unused.length) return;
          change(next);
        }}
        noun="record"
        addLabel="Add a record"
        create={() =>
          unused[0]
            ? { database: unused[0].database, namespace: unused[0].namespace, id: "" }
            : { database: "", namespace: "", id: "" }
        }
        ordered={false}
        beside
        path="taxonomicRecords"
        render={(r, set) => {
          const namespace = byKey.get(keyOf(r));
          const choices = namespaces.filter(
            (n) => keyOf(n) === keyOf(r) || !records.some((o) => keyOf(o) === keyOf(n)),
          );
          const href =
            namespace?.resolver && r.id.trim()
              ? namespace.resolver.replace("%s", encodeURIComponent(r.id.trim()))
              : undefined;
          return (
            <div className={fieldStyles.grid}>
              <SelectField
                label="Database"
                span={2}
                options={choices.map((n) => [keyOf(n), labelOf(n)] as const)}
                value={keyOf(r)}
                onChange={(key) => {
                  const n = byKey.get(key)!;
                  set({ database: n.database, namespace: n.namespace, id: r.id });
                }}
              />
              <TextField
                label="Identifier"
                span={3}
                path="id"
                autoComplete="off"
                value={r.id}
                onChange={(typed) => {
                  const pasted = recordOfUrl(typed, choices);
                  set(pasted ?? { ...r, id: typed });
                }}
                hint={namespace ? namespace.databaseName : undefined}
              />
              <span className={styles.open}>
                {href && (
                  <a href={href} target="_blank" rel="external noopener">
                    Open
                    <span className={css({ srOnly: true })}>
                      {" "}
                      the {r.database} record (new tab)
                    </span>
                  </a>
                )}
              </span>
            </div>
          );
        }}
      />
    </fieldset>
  );
}
