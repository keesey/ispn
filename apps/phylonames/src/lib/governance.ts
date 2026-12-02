import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The Society's council and committees, from content/society/governance.json (edited in the
 * CMS). Read on every call, like the Code's toc.json, so the dev server sees edits.
 */
export interface Person {
  name: string;
  organization?: string;
  email?: string;
}

export interface Officer extends Person {
  /** E.g. "President", "Treasurer". */
  title: string;
}

export interface Committee {
  /** Anchor on the About page, e.g. "cpn" for /about#cpn. */
  id: string;
  name: string;
  /** E.g. "Chair", "Members". */
  groups: { name: string; members: Person[] }[];
}

export interface Governance {
  officers: Officer[];
  atLarge: Person[];
  committees: Committee[];
}

export function getGovernance(): Governance {
  const file = path.join(process.cwd(), "../../content/society/governance.json");
  return JSON.parse(readFileSync(file, "utf8"));
}
