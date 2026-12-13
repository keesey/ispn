"use client";

import type { TaxonomicNamespace } from "@ispn/regnum-db";
import type { TaxonomicRecord } from "@ispn/regnum-schema";
import { css } from "@ispn/ui/css";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { findTaxonomicRecords, type Found, type TaxonQuery } from "../taxa";
import { fieldStyles, ListEditor, SelectField, TextField } from "./fields";

/**
 * The records in taxonomic databases (GBIF, NCBI Taxonomy, …) that a species specifier or the
 * clade name is: a database's namespace and the record's identifier there, at most one in each
 * namespace. Pasting a record's URL fills in both, and "Find" looks the name up in them.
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
  query,
}: {
  records: TaxonomicRecord[] | undefined;
  onChange: (records: TaxonomicRecord[] | undefined) => void;
  /** What the records are of, for the hint: "species", "clade". */
  what: string;
  /** What to look up with "Find"; none until there is a name to look up. */
  query?: TaxonQuery;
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
        Optional: the {what}’s record in any of these databases, one in each. Find them by name, or
        paste a record’s URL to fill in both fields.
      </p>
      <Finder query={query} records={records} onChange={change} />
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

const finderStyles = {
  bar: css({ display: "flex", flexWrap: "wrap", gap: "2", alignItems: "center", marginBlock: "3" }),
  panel: css({
    marginBottom: "4",
    padding: "3",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    fontSize: "sm",
    "& > * + *": { marginTop: "3" },
  }),
  database: css({ fontWeight: "600", color: "heading" }),
  candidates: css({
    margin: "0",
    padding: "0",
    listStyle: "none",
    "& > li": { display: "flex", gap: "2", alignItems: "baseline", marginTop: "1" },
  }),
  best: css({
    paddingInline: "1.5",
    borderRadius: "control",
    background: "success.surface",
    color: "success",
    fontSize: "xs",
    fontWeight: "600",
  }),
  muted: css({ color: "text.muted" }),
};

/**
 * "Find": the records each database has with the name, best match first, each to add (or to put
 * in place of the database's record). The best matches are those regnum:taxa would link.
 */
function Finder({
  query,
  records,
  onChange,
}: {
  query: TaxonQuery | undefined;
  records: TaxonomicRecord[];
  onChange: (records: TaxonomicRecord[]) => void;
}) {
  const namespaces = useContext(NamespacesContext);
  const [found, setFound] = useState<{ name: string; results: Found[] } | undefined>();
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const byKey = new Map(namespaces.map((n) => [keyOf(n), n]));
  const current = (r: { database: string; namespace: string }) =>
    records.find((o) => keyOf(o) === keyOf(r));

  const find = () =>
    start(async () => {
      setFailed(false);
      try {
        setFound({ name: query!.name, results: await findTaxonomicRecords(query) });
      } catch {
        setFailed(true);
      }
    });

  /** Adds a record, or puts it in place of its namespace's record. */
  const add = (record: TaxonomicRecord) =>
    onChange(
      current(record)
        ? records.map((o) => (keyOf(o) === keyOf(record) ? record : o))
        : [...records, record],
    );

  const results = found?.results ?? [];
  const withRecords = results.filter((f) => "choice" in f && f.choice);
  const best = withRecords.flatMap((f) =>
    "choice" in f && f.choice?.verdict === "sure" && !current(f)
      ? [{ database: f.database, namespace: f.namespace, id: f.choice.candidates[0]!.id }]
      : [],
  );
  const none = results.filter((f) => "choice" in f && !f.choice);
  const errors = results.filter((f) => "error" in f);

  return (
    <>
      <div className={finderStyles.bar}>
        <button
          type="button"
          className={fieldStyles.small}
          disabled={!query || pending}
          onClick={find}
        >
          {pending ? "Finding…" : query ? `Find “${query.name}”` : "Find"}
        </button>
        {!query && <span className={fieldStyles.hint}>Enter the name to find its records.</span>}
        {found && (
          <button type="button" className={fieldStyles.small} onClick={() => setFound(undefined)}>
            Close
          </button>
        )}
      </div>
      <div role="status" className={css({ srOnly: !failed })}>
        {failed
          ? "The databases couldn’t be searched. Try again later."
          : found && !pending
            ? `Found records in ${withRecords.length} of ${results.length} databases.`
            : ""}
      </div>
      {found && (
        <div className={finderStyles.panel}>
          {best.length > 0 && (
            <button
              type="button"
              className={fieldStyles.small}
              onClick={() => onChange([...records, ...best])}
            >
              Add the {best.length === 1 ? "best match" : `${best.length} best matches`}
            </button>
          )}
          {withRecords.map((f) => {
            if (!("choice" in f) || !f.choice) return null;
            const namespace = byKey.get(keyOf(f));
            const sure = f.choice.verdict === "sure";
            return (
              <div key={keyOf(f)}>
                <div>
                  <span className={finderStyles.database}>
                    {namespace ? labelOf(namespace) : keyOf(f)}
                  </span>
                  {!sure && (
                    <span className={finderStyles.muted}>
                      {" "}
                      · {f.choice.reason}: choose the one, if any
                    </span>
                  )}
                </div>
                <ul className={finderStyles.candidates}>
                  {f.choice.candidates.map((c) => {
                    const record = { database: f.database, namespace: f.namespace, id: c.id };
                    const href = namespace?.resolver?.replace("%s", encodeURIComponent(c.id));
                    const linked = current(record);
                    return (
                      <li key={c.id}>
                        {linked?.id === c.id ? (
                          <span className={finderStyles.muted}>Added</span>
                        ) : (
                          <button
                            type="button"
                            className={fieldStyles.small}
                            onClick={() => add(record)}
                          >
                            {linked ? "Use instead" : "Add"}
                            <span className={css({ srOnly: true })}>
                              {" "}
                              {f.database} {c.id}
                            </span>
                          </button>
                        )}
                        <span>
                          {sure && <span className={finderStyles.best}>Best match</span>}{" "}
                          {href ? (
                            <a href={href} target="_blank" rel="external noopener">
                              <i>{c.name}</i>
                            </a>
                          ) : (
                            <i>{c.name}</i>
                          )}
                          {c.authorship && ` ${c.authorship}`}
                          {c.note && <span className={finderStyles.muted}> · {c.note}</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {none.length > 0 && (
            <p className={finderStyles.muted}>
              Not found in {none.map((f) => f.database).join(", ")}.
            </p>
          )}
          {errors.length > 0 && (
            <p className={finderStyles.muted}>
              {errors.map((f) => f.database).join(", ")} didn’t answer. Try again later.
            </p>
          )}
        </div>
      )}
    </>
  );
}
