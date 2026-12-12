/**
 * Finds the records in taxonomic databases (GBIF, PBDB, Catalogue of Life, WoRMS, NCBI Taxonomy,
 * Open Tree) that RegNum's species specifiers and clade names are, by name, and writes them as a
 * CSV for checking:
 *
 *   yarn workspace @ispn/migrate regnum:taxa <out.csv> [--apply] [--only=GBIF,PBDB]
 *
 * Reads the database (DATABASE_URL, as regnum:import). With --apply it also links the sure
 * matches; it never replaces a link already made. Responses are cached in .cache/regnum-taxa (see
 * taxa-sources.ts), so a rerun, or --apply after checking the CSV, asks only about new names.
 *
 * A match is "sure" when exactly one record has the name in the realm (zoological, botanical, …)
 * the name's code puts it in, and its year, if the database gives one, is the species' year;
 * or when, among several, exactly one has that year. Otherwise it is "doubtful", for someone to
 * check. "differs" is a sure match to a record other than the one already linked. A clade name's
 * realm is its preexisting name's code, or else the code its species specifiers all share.
 */
import { writeFileSync } from "node:fs";
import { createDb, tables as t } from "@ispn/regnum-db";
import { eq } from "drizzle-orm";
import "./regnum-source.ts"; // loads apps/phyloregnum/.env.local for DATABASE_URL
import {
  type Candidate,
  type Query,
  type Realm,
  sent,
  type Source,
  SOURCES,
} from "./taxa-sources.ts";

const REALMS: Record<string, Realm> = {
  ICZN: "zoological",
  ICNafp: "botanical",
  ICNCP: "botanical",
  ICNP: "bacterial",
  ICVCN: "viral",
};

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
  year?: string;
  code?: string;
  query?: Query;
  /** Why it isn't looked up, if it isn't. */
  skipped?: string;
  /** Linked records, by "database/namespace". */
  linked: Map<string, string>;
}

type Verdict = "sure" | "doubtful" | "differs";

interface Proposal {
  subject: Subject;
  source: Source;
  verdict: Verdict;
  candidates: Candidate[];
  reason: string;
}

/** For comparing names: without accents, quotes or case. */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[‘’'"]/g, "")
    .toLowerCase()
    .trim();

/** The first year in an authorship: "(Linnaeus, 1758)" → "1758". */
const yearOf = (s: string | undefined) => /\b(1[5-9]\d\d|20\d\d)\b/.exec(s ?? "")?.[1];

/** The species name as databases spell it, from RegNum's "_Agama agama_" (none for oddities). */
function speciesQueryName(label: string): string | undefined {
  const plain = label.replace(/[_‘’]/g, "").replace(/\s+/g, " ").trim();
  return /^[A-Z][\p{Ll}-]+ [\p{Ll}-]+( [\p{Ll}-]+)?$/u.test(plain) ? plain : undefined;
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
    const plain = /^[A-Z][a-z]+$/.test(name);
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

/** What a database's records say of a subject. */
function judge(subject: Subject, source: Source, found: Candidate[]): Proposal | undefined {
  const query = subject.query!;
  const seen = new Set<string>();
  const candidates = found.filter(
    (c) =>
      fold(c.name) === fold(query.name) &&
      (!query.realm || !c.realm || c.realm === query.realm) &&
      !seen.has(c.id) &&
      seen.add(c.id),
  );
  if (!candidates.length) return undefined;
  const proposal = (verdict: Verdict, chosen: Candidate[], reason: string): Proposal => {
    const existing = subject.linked.get(key(source.database, source.namespace));
    if (verdict === "sure" && existing && existing !== chosen[0]!.id) {
      return {
        subject,
        source,
        verdict: "differs",
        candidates: chosen,
        reason: `linked to ${existing}`,
      };
    }
    return { subject, source, verdict, candidates: chosen, reason };
  };
  if (candidates.length === 1) {
    const year = yearOf(candidates[0]!.authorship);
    return subject.year && year && year !== subject.year
      ? proposal("doubtful", candidates, `its year is ${year}`)
      : proposal("sure", candidates, "");
  }
  const sameYear = subject.year
    ? candidates.filter((c) => yearOf(c.authorship) === subject.year)
    : [];
  return sameYear.length === 1
    ? proposal("sure", sameYear, `the only one of ${candidates.length} from ${subject.year}`)
    : proposal("doubtful", candidates, `${candidates.length} records`);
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
    const before = sent.get(tag) ?? 0;
    results.set(k, await source.lookup(query));
    if ((sent.get(tag) ?? 0) > before) {
      await new Promise((resolve) => setTimeout(resolve, source.pauseMs));
    }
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
    // Where something is linked already, only a different sure match is worth showing.
    .filter(
      (p) =>
        p.verdict === "differs" ||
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
      `different from what is linked. Not looked up: ${subjects.length - looked.length}.`,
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
