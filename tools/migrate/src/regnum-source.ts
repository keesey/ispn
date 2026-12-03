/**
 * Where the RegNum importer's records come from:
 *
 * - FLMNH's dump of the old database (every submission, with its history), given by path as an
 *   argument or REGNUM_DUMP (in apps/phyloregnum/.env.local). It holds private data, so it stays
 *   outside the repository.
 * - Otherwise the public snapshot (apps/phyloregnum/data/snapshot.json), e.g. in CI.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Registration } from "../../../packages/regnum-schema/src/model.ts";
import type { SnapshotFile } from "../../../packages/regnum-schema/src/snapshot.ts";
import { readDump, type Row } from "./regnum-dump.ts";
import { toRegistration as fromLegacy, type Backfill } from "./regnum-legacy.ts";
import { toRegistration as fromSnapshot } from "./regnum-model.ts";

export const ROOT = path.join(import.meta.dirname, "../../..");

if (!process.env.DATABASE_URL || !process.env.REGNUM_DUMP) {
  try {
    process.loadEnvFile(path.join(ROOT, "apps/phyloregnum/.env.local"));
  } catch {
    // Not there: the database and dump are reported missing where they're needed.
  }
}

export interface Source {
  description: string;
  records: { registration: Registration; backfill?: Backfill }[];
}

/** Who imported records from the snapshot, in place of a submitter's account. */
const IMPORTER = "import:phyloregnum.org";

export function loadSource(dump = process.argv[2] ?? process.env.REGNUM_DUMP): Source {
  if (dump) {
    const tables = readDump(dump);
    const changes = new Map<string, Row[]>();
    for (const change of tables.status_change) {
      const id = change.submission_id ?? "";
      changes.set(id, [...(changes.get(id) ?? []), change]);
    }
    return {
      description: `the old database's dump (${tables.submissions.length} submissions)`,
      records: tables.submissions.map((row) => fromLegacy(row, changes.get(row.id ?? "") ?? [])),
    };
  }
  const snapshot: SnapshotFile = JSON.parse(
    readFileSync(path.join(ROOT, "apps/phyloregnum/data/snapshot.json"), "utf8"),
  );
  return {
    description: `the public snapshot (${snapshot.records.length} records)`,
    records: snapshot.records.map((record) => ({
      registration: { ...fromSnapshot(record), submitterId: IMPORTER },
    })),
  };
}
