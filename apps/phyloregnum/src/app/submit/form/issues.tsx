"use client";

import { createContext, useContext, type ReactNode } from "react";

/**
 * Ties the validator's issues to the fields they are about. The form lists each issue in its
 * section with an id; a field or list item whose path an issue names points to it with
 * aria-describedby, so a screen reader reads the problem with the field, and a field with an
 * error is marked aria-invalid.
 *
 * Paths are the validator's ("definition.text", "definitionalAuthors[0].email"). Editors that are
 * reused in several places (a publication, a list item) take their place from an IssueScope
 * around them and name only their own part ("date").
 */

export interface IssueRef {
  id: string;
  path: string;
  severity: "error" | "warning";
}

interface Scope {
  base: string;
  issues: readonly IssueRef[];
}

const IssueContext = createContext<Scope>({ base: "", issues: [] });

function join(base: string, path: string): string {
  if (!base) return path;
  if (!path) return base;
  return path.startsWith("[") ? `${base}${path}` : `${base}.${path}`;
}

/** Provides the issues to the form (once they are shown), at the root of the paths. */
export function IssueProvider({
  issues,
  children,
}: {
  issues: readonly IssueRef[];
  children: ReactNode;
}) {
  return <IssueContext.Provider value={{ base: "", issues }}>{children}</IssueContext.Provider>;
}

/** Places the editors inside it at a path: "publication", "[2]". */
export function IssueScope({ path, children }: { path: string; children: ReactNode }) {
  const scope = useContext(IssueContext);
  return (
    <IssueContext.Provider value={{ ...scope, base: join(scope.base, path) }}>
      {children}
    </IssueContext.Provider>
  );
}

/**
 * The attributes for an element the issues at `path` are about: aria-describedby pointing to them
 * (after any description of its own), and aria-invalid if one is an error. Nothing without a path.
 */
export function useIssueProps(
  path: string | undefined,
  describedBy?: string,
): { "aria-describedby"?: string; "aria-invalid"?: true } {
  const { base, issues } = useContext(IssueContext);
  const found = path === undefined ? [] : issues.filter((i) => i.path === join(base, path));
  const ids = [describedBy, ...found.map((i) => i.id)].filter(Boolean).join(" ");
  return {
    ...(ids ? { "aria-describedby": ids } : {}),
    ...(found.some((i) => i.severity === "error") ? { "aria-invalid": true } : {}),
  };
}
