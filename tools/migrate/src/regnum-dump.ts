/**
 * Reads the old RegNum database from a MariaDB/MySQL dump (mysqldump output, optionally gzipped):
 * the rows of the tables the importer needs, as objects of column name to text (or null).
 *
 * Only `submissions`, `status_change` and `users` hold data that matters; the other tables are
 * empty or belong to unused parts of the old application (docs/REBUILD_PLAN.md).
 */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

export type Row = Record<string, string | null>;

/** The tables the importer reads. */
export interface LegacyTables {
  submissions: Row[];
  status_change: Row[];
  users: Row[];
}

const TABLES = new Set<string>(["submissions", "status_change", "users"]);

const ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", "0": "\0", Z: "\x1a" };

/** The rows of `INSERT INTO … VALUES (…),(…);` starting at `start`, just after VALUES. */
function parseValues(sql: string, start: number): (string | null)[][] {
  const rows: (string | null)[][] = [];
  let i = start;
  for (;;) {
    while (sql[i] === "," || sql[i] === " " || sql[i] === "\n") i++;
    if (sql[i] !== "(") break;
    i++;
    const row: (string | null)[] = [];
    for (;;) {
      if (sql[i] === "'") {
        let value = "";
        i++;
        for (;;) {
          const c = sql[i]!;
          if (c === "\\") {
            const next = sql[i + 1]!;
            value += ESCAPES[next] ?? next;
            i += 2;
          } else if (c === "'" && sql[i + 1] === "'") {
            value += "'";
            i += 2;
          } else if (c === "'") {
            i++;
            break;
          } else {
            value += c;
            i++;
          }
        }
        row.push(value);
      } else {
        let end = i;
        while (sql[end] !== "," && sql[end] !== ")") end++;
        const token = sql.slice(i, end).trim();
        row.push(token === "NULL" ? null : token);
        i = end;
      }
      if (sql[i] === ",") {
        i++;
        continue;
      }
      i++; // ")"
      break;
    }
    rows.push(row);
  }
  return rows;
}

export function readDump(path: string): LegacyTables {
  const bytes = readFileSync(path);
  const sql = (path.endsWith(".gz") ? gunzipSync(bytes) : bytes).toString("utf8");

  const columns = new Map<string, string[]>();
  for (const match of sql.matchAll(/CREATE TABLE `(\w+)` \(\n([\s\S]*?)\n\)/g)) {
    columns.set(
      match[1]!,
      [...match[2]!.matchAll(/^\s+`(\w+)` /gm)].map((column) => column[1]!),
    );
  }

  const tables: LegacyTables = { submissions: [], status_change: [], users: [] };
  for (const match of sql.matchAll(/^INSERT INTO `(\w+)` VALUES /gm)) {
    const table = match[1]!;
    if (!TABLES.has(table)) continue;
    const names = columns.get(table);
    if (!names) throw new Error(`No CREATE TABLE for ${table}`);
    for (const values of parseValues(sql, match.index + match[0].length)) {
      tables[table as keyof LegacyTables].push(
        Object.fromEntries(names.map((name, i) => [name, values[i] ?? null])),
      );
    }
  }
  return tables;
}
