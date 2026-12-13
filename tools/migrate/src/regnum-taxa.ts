/**
 * Finds the records in taxonomic databases (GBIF, PBDB, Catalogue of Life, WoRMS, NCBI Taxonomy,
 * Open Tree) that RegNum's species specifiers and clade names are, by name, and writes them as
 * a CSV for checking:
 *
 *   yarn workspace @ispn/migrate regnum:taxa <out.csv> [--apply] [--only=GBIF,PBDB]
 *
 * Reads the database (DATABASE_URL, as regnum:import). With --apply it also links the sure
 * matches; it never replaces a link already made. Responses are cached in .cache/regnum-taxa (see
 * taxa-sources.ts), so a rerun, or --apply after checking the CSV, asks only about new names.
 *
 * Matches are judged by @ispn/taxa's rules (packages/taxa/src/match.ts): "sure" or "doubtful".
 * Here, "differs" is a sure match to a record other than the one already linked; "questioned", a
 * linked record now doubtful. A clade name's realm is its preexisting name's code, or else the
 * code its species specifiers all share.
 */
import { writeFileSync } from "node:fs";
import { createDb, tables as t } from "@ispn/regnum-db";
import { eq } from "drizzle-orm";
import "./regnum-source.ts"; // loads apps/phyloregnum/.env.local for DATABASE_URL
import {
  type Candidate,
  choose,
  cladeQueryName,
  type Query,
  REALMS,
  type Source,
  SOURCES,
  speciesQueryName,
  yearOf,
} from "@ispn/taxa";
import { cachedFetch, sent } from "./taxa-cache.ts";

/** A species specifier or a clade name, with what it is already linked to. */
interface Subject {
  kind: "specifier" | "name";
  /** The specifier's id, or the name's registration's. */
  id: string;
  number: number | null;
  status: string;
  /** As RegNum has it: "_Proteus anguinus_", "Testudininae". */
  label: string;
  authority: string;
  /** A species specifier's authors, without the year. */
  authors?: string;
  year?: string;
  code?: string;
  query?: Query;
  /** Why it isn't looked up, if it isn't. */
  skipped?: string;
  /** Linked records, by "database/namespace". */
  linked: Map<string, string>;
}

type Verdict = "sure" | "doubtful" | "differs" | "questioned";

interface Proposal {
  subject: Subject;
  source: Source;
  verdict: Verdict;
  candidates: Candidate[];
  reason: string;
}

const key = (database: string, namespace: string) => `${database}/${namespace}`;

async function loadSubjects(
  db: ReturnType<typeof createDb>,
  namespaceKeys: Map<string, string>,
): Promise<Subject[]> {
  const [specifierRows, nameRows, specifierLinks, nameLinks] = await Promise.all([
    db
      .select({
        id: t.specifiers.id,
        registrationId: t.specifiers.registrationId,
        number: t.registrations.number,
        status: t.registrations.status,
        name: t.specifiers.speciesName,
        authors: t.specifiers.speciesAuthors,
        year: t.specifiers.speciesYear,
        code: t.specifiers.speciesCode,
      })
      .from(t.specifiers)
      .innerJoin(t.registrations, eq(t.registrations.id, t.specifiers.registrationId))
      .where(eq(t.specifiers.kind, "species")),
    db
      .select({
        id: t.names.registrationId,
        number: t.registrations.number,
        status: t.registrations.status,
        spelling: t.names.spelling,
        preexisting: t.names.preexistingSpelling,
        code: t.names.preexistingCode,
      })
      .from(t.names)
      .innerJoin(t.registrations, eq(t.registrations.id, t.names.registrationId)),
    db
      .select({
        id: t.specifierTaxonomicRecords.specifierId,
        namespaceId: t.specifierTaxonomicRecords.namespaceId,
        externalId: t.specifierTaxonomicRecords.externalId,
      })
      .from(t.specifierTaxonomicRecords),
    db
      .select({
        id: t.nameTaxonomicRecords.registrationId,
        namespaceId: t.nameTaxonomicRecords.namespaceId,
        externalId: t.nameTaxonomicRecords.externalId,
      })
      .from(t.nameTaxonomicRecords),
  ]);
  const linked = new Map<string, Map<string, string>>();
  for (const l of [...specifierLinks, ...nameLinks]) {
    const namespace = namespaceKeys.get(l.namespaceId)!;
    linked.set(l.id, (linked.get(l.id) ?? new Map()).set(namespace, l.externalId));
  }

  // The codes of each registration's species specifiers, for names with no code of their own.
  const codes = new Map<string, Set<string>>();
  for (const s of specifierRows) {
    if (s.code) codes.set(s.registrationId, (codes.get(s.registrationId) ?? new Set()).add(s.code));
  }

  const species = specifierRows.map((s): Subject => {
    const name = speciesQueryName(s.name ?? "");
    const realm = s.code ? REALMS[s.code] : undefined;
    return {
      kind: "specifier",
      id: s.id,
      number: s.number,
      status: s.status,
      label: s.name ?? "",
      authority: [s.authors, s.year].filter(Boolean).join(" "),
      authors: s.authors ?? undefined,
      year: yearOf(s.year ?? undefined),
      code: s.code ?? undefined,
      query: name ? { name, realm } : undefined,
      skipped: name ? undefined : "not a binomial or trinomial",
      linked: linked.get(s.id) ?? new Map(),
    };
  });
  const names = nameRows.map((n): Subject => {
    const name = n.preexisting ?? n.spelling;
    const shared = codes.get(n.id);
    const code =
      n.code && n.code !== "none" ? n.code : shared?.size === 1 ? [...shared][0] : undefined;
    const plain = cladeQueryName(name) !== undefined;
    return {
      kind: "name",
      id: n.id,
      number: n.number,
      status: n.status,
      label: n.preexisting && n.preexisting !== n.spelling ? `${n.spelling} (${name})` : name,
      authority: "",
      code,
      query: plain ? { name, realm: code ? REALMS[code] : undefined } : undefined,
      skipped: plain ? undefined : "not a single Latin word",
      linked: linked.get(n.id) ?? new Map(),
    };
  });
  return [...species, ...names];
}

/** What a database's records say of a subject, beside what it is linked to already. */
function judge(subject: Subject, source: Source, found: Candidate[]): Proposal | undefined {
  const query = subject.query!;
  const choice = choose(
    { name: query.name, realm: query.realm, authors: subject.authors, year: subject.year },
    found,
  );
  if (!choice) return undefined;
  const { verdict, candidates, reason } = choice;
  const existing = subject.linked.get(key(source.database, source.namespace));
  if (verdict === "sure" && existing && existing !== candidates[0]!.id) {
    return { subject, source, verdict: "differs", candidates, reason: `linked to ${existing}` };
  }
  if (verdict === "doubtful" && existing && candidates.some((c) => c.id === existing)) {
    return {
      subject,
      source,
      verdict: "questioned",
      candidates: candidates.filter((c) => c.id === existing),
      reason: `linked, but ${reason}`,
    };
  }
  return { subject, source, verdict, candidates, reason };
}

/** Looks each distinct name up in one database, in turn. */
async function run(source: Source, subjects: Subject[]): Promise<Proposal[]> {
  const queries = new Map<string, Query>();
  for (const s of subjects) {
    if (s.query) queries.set(`${s.query.name}\u0000${s.query.realm ?? ""}`, s.query);
  }
  const results = new Map<string, Candidate[]>();
  const tag = source.database.toLowerCase();
  let done = 0;
  for (const [k, query] of queries) {
    results.set(k, await source.lookup(query, cachedFetch));
    if (++done % 250 === 0) console.log(`  ${source.database}: ${done} of ${queries.size} names`);
  }
  console.log(`  ${source.database}: done (${queries.size} names, ${sent.get(tag) ?? 0} requests)`);
  return subjects.flatMap((s) => {
    if (!s.query) return [];
    const proposal = judge(s, source, results.get(`${s.query.name}\u0000${s.query.realm ?? ""}`)!);
    return proposal ? [proposal] : [];
  });
}

const csv = (values: (string | number | null | undefined)[]) =>
  values.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",");

function resolve(resolvers: Map<string, string | null>, source: Source, id: string) {
  const resolver = resolvers.get(key(source.database, source.namespace));
  return resolver ? resolver.replace("%s", encodeURIComponent(id)) : "";
}

async function main() {
  const args = process.argv.slice(2);
  const out = args.find((a) => !a.startsWith("--"));
  const apply = args.includes("--apply");
  const only = args
    .find((a) => a.startsWith("--only="))
    ?.slice("--only=".length)
    .split(",");
  if (!out) {
    console.error("Usage: regnum:taxa <out.csv> [--apply] [--only=GBIF,PBDB]");
    process.exit(1);
  }
  const sources = SOURCES.filter((s) => !only || only.includes(s.database));

  const db = createDb();
  const namespaces = await db
    .select({
      id: t.taxonomicNamespaces.id,
      database: t.taxonomicDatabases.abbreviation,
      namespace: t.taxonomicNamespaces.name,
      resolver: t.taxonomicNamespaces.resolver,
    })
    .from(t.taxonomicNamespaces)
    .innerJoin(t.taxonomicDatabases, eq(t.taxonomicDatabases.id, t.taxonomicNamespaces.databaseId));
  const namespaceIds = new Map(namespaces.map((n) => [key(n.database, n.namespace), n.id]));
  const resolvers = new Map(namespaces.map((n) => [key(n.database, n.namespace), n.resolver]));
  for (const s of sources) {
    if (!namespaceIds.has(key(s.database, s.namespace))) {
      throw new Error(`No namespace ${key(s.database, s.namespace)}: run db:migrate`);
    }
  }

  const subjects = await loadSubjects(
    db,
    new Map(namespaces.map((n) => [n.id, key(n.database, n.namespace)])),
  );
  const looked = subjects.filter((s) => s.query);
  console.log(
    `${looked.length} of ${subjects.length} species specifiers and clade names to look up, in ` +
      `${new Set(looked.map((s) => s.query!.name)).size} names.`,
  );
  const proposals = (await Promise.all(sources.map((s) => run(s, subjects)))).flat();

  const rows = proposals
    // Where something is linked already, only a different sure match, or doubts about the linked
    // record, are worth showing.
    .filter(
      (p) =>
        p.verdict === "differs" ||
        p.verdict === "questioned" ||
        !p.subject.linked.has(key(p.source.database, p.source.namespace)),
    )
    .sort(
      (a, b) =>
        a.verdict.localeCompare(b.verdict) ||
        a.subject.kind.localeCompare(b.subject.kind) ||
        (a.subject.number ?? 0) - (b.subject.number ?? 0) ||
        a.subject.label.localeCompare(b.subject.label) ||
        a.source.database.localeCompare(b.source.database),
    );
  const lines = [
    csv([
      "verdict",
      "database",
      "namespace",
      "record",
      "url",
      "record name",
      "about the record",
      "reason",
      "kind",
      "number",
      "status",
      "name",
      "authority",
      "code",
      "id",
    ]),
    ...rows.flatMap((p) =>
      p.candidates.map((c) =>
        csv([
          p.verdict,
          p.source.database,
          p.source.namespace,
          c.id,
          resolve(resolvers, p.source, c.id),
          [c.name, c.authorship].filter(Boolean).join(" "),
          c.note,
          p.reason,
          p.subject.kind,
          p.subject.number,
          p.subject.status,
          p.subject.label,
          p.subject.authority,
          p.subject.code,
          p.subject.id,
        ]),
      ),
    ),
  ];
  writeFileSync(out, lines.join("\n") + "\n");

  const count = (verdict: Verdict) => rows.filter((p) => p.verdict === verdict).length;
  console.log(
    `Wrote ${out}: ${count("sure")} sure, ${count("doubtful")} doubtful, ${count("differs")} ` +
      `different from what is linked, ${count("questioned")} linked but doubtful. Not looked up: ${subjects.length - looked.length}.`,
  );
  for (const s of sources) {
    const mine = rows.filter((p) => p.source === s);
    console.log(
      `  ${s.database}: ${mine.filter((p) => p.verdict === "sure").length} sure, ` +
        `${mine.filter((p) => p.verdict !== "sure").length} to check`,
    );
  }

  if (apply) {
    const sure = rows.filter((p) => p.verdict === "sure");
    const row = (p: Proposal) => ({
      namespaceId: namespaceIds.get(key(p.source.database, p.source.namespace))!,
      externalId: p.candidates[0]!.id,
    });
    let added = 0;
    await db.transaction(async (tx) => {
      for (const p of sure) {
        const inserted =
          p.subject.kind === "specifier"
            ? await tx
                .insert(t.specifierTaxonomicRecords)
                .values({ specifierId: p.subject.id, ...row(p) })
                .onConflictDoNothing()
                .returning({ id: t.specifierTaxonomicRecords.specifierId })
            : await tx
                .insert(t.nameTaxonomicRecords)
                .values({ registrationId: p.subject.id, ...row(p) })
                .onConflictDoNothing()
                .returning({ id: t.nameTaxonomicRecords.registrationId });
        added += inserted.length;
      }
    });
    console.log(`Linked ${added} records.`);
  }
  await db.$client.end();
}

await main();
