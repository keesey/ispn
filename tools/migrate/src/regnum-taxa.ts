/**
 * Finds the records in taxonomic databases (GBIF, PBDB, Catalogue of Life, WoRMS, NCBI Taxonomy,
 * Open Tree, ZooBank, IPNI, Index Fungorum) that RegNum's species specifiers and converted clade
 * names' preexisting names are, by name, and writes them as a CSV for checking (new clade names
 * are in no database but RegNum):
 *
 *   yarn workspace @ispn/migrate regnum:taxa <out.csv> [--apply] [--only=GBIF,PBDB] [--extant]
 *
 * Reads the database (DATABASE_URL, as regnum:import). With --apply it also links the sure
 * matches; it never replaces a link already made. Responses are cached in .cache/regnum-taxa (see
 * taxa-sources.ts), so a rerun, or --apply after checking the CSV, asks only about new names.
 *
 * Matches are judged by @ispn/taxa's rules (packages/taxa/src/match.ts): "sure" or "doubtful".
 * Here, "differs" is a sure match to a record other than the one already linked; "questioned", a
 * linked record now doubtful. A clade name's realm is its preexisting name's code, or else the
 * code its species specifiers all share.
 *
 * Where someone has checked, data/regnum-taxa.yaml says which record a species or a clade name
 * is in a database, or that none is: "decided". With --apply a decision replaces or removes a
 * link already made.
 *
 * With --extant it also says whether each species specifier RegNum leaves unmarked is extant, from
 * its records (linked, or linked by this run): extinct where PBDB, WoRMS or Open Tree mark it so;
 * extant where PBDB or WoRMS mark it so, or NCBI Taxonomy has it (NCBI has few extinct species,
 * those with sequenced fossils). Where they disagree, or say nothing, data/regnum-taxa.yaml can
 * decide. It writes them beside the CSV (<out>.extant.csv), and --apply marks the specifiers. It
 * never changes a specifier RegNum marks.
 *
 * With --apply it then saves the public records' links and marks in the repository
 * (data/regnum-taxa-links.tsv, data/regnum-taxa-extant.tsv), where regnum:import reads them back:
 * commit them. See taxa-links.ts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createDb, tables as t } from "@ispn/regnum-db";
import { and, eq, isNull } from "drizzle-orm";
import { parse } from "yaml";
import { z } from "zod";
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
import { EXTANT_FILE, LINKS_FILE, saveHeld } from "./taxa-links.ts";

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
  parenthetical?: boolean;
  code?: string;
  /** A species specifier's mark, as RegNum has it. */
  extant?: boolean | null;
  query?: Query;
  /** Why it isn't looked up, if it isn't. */
  skipped?: string;
  /** Linked records, by "database/namespace". */
  linked: Map<string, string>;
}

type Verdict = "sure" | "doubtful" | "differs" | "questioned" | "decided";

/** A checked record: a species' (wherever it is a specifier) or a registered clade name's. */
const Decision = z
  .object({
    species: z.string().optional(),
    number: z.number().int().optional(),
    database: z.string(),
    /** Its identifier in the database's namespace, or null for none. */
    record: z.string().nullable(),
    note: z.string().optional(),
  })
  .strict()
  .refine((d) => Boolean(d.species) !== (d.number !== undefined), "Give a species or a number.");
type Decision = z.infer<typeof Decision>;

/** Whether a species is extant, where its records disagree or say nothing. */
const ExtantDecision = z
  .object({ species: z.string(), extant: z.boolean(), note: z.string().optional() })
  .strict();
type ExtantDecision = z.infer<typeof ExtantDecision>;

const DECISIONS = path.join(import.meta.dirname, "../data/regnum-taxa.yaml");

const decisionKey = (database: string, subject: string) => `${database}\u0000${subject}`;

/** Whom a decision is about: a species by the name looked up, a clade name by its number. */
const decisionSubject = (s: Subject) =>
  s.kind === "specifier" ? (s.query?.name ?? "") : `#${s.number}`;

function loadDecisions(): {
  decisions: Map<string, Decision>;
  extant: Map<string, ExtantDecision>;
} {
  const decisions = new Map<string, Decision>();
  const extant = new Map<string, ExtantDecision>();
  for (const raw of (parse(readFileSync(DECISIONS, "utf8")) ?? []) as unknown[]) {
    if (raw && typeof raw === "object" && "extant" in raw) {
      const d = ExtantDecision.parse(raw);
      if (extant.has(d.species)) throw new Error(`Decided twice: ${d.species} extant`);
      extant.set(d.species, d);
      continue;
    }
    const d = Decision.parse(raw);
    const k = decisionKey(d.database, d.species ?? `#${d.number}`);
    if (decisions.has(k))
      throw new Error(`Decided twice: ${d.species ?? `#${d.number}`} in ${d.database}`);
    decisions.set(k, d);
  }
  return { decisions, extant };
}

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
        parenthetical: t.specifiers.speciesParenthetical,
        code: t.specifiers.speciesCode,
        extant: t.specifiers.extant,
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
        authors: t.names.preexistingAuthors,
        date: t.publications.date,
      })
      .from(t.names)
      .innerJoin(t.registrations, eq(t.registrations.id, t.names.registrationId))
      .leftJoin(t.publications, eq(t.publications.id, t.names.preexistingPublicationId))
      // Only a preexisting name is in taxonomic databases: a new clade name is in none.
      .where(eq(t.names.type, "converted")),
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
      parenthetical: s.parenthetical ?? false,
      code: s.code ?? undefined,
      extant: s.extant,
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
    // The preexisting name's authors and year, as the submission form's "Find" gives them.
    const authors = (n.authors ?? [])
      .map((a) => a.family.trim())
      .filter(Boolean)
      .join(" & ");
    const year = yearOf(n.date ?? undefined);
    return {
      kind: "name",
      id: n.id,
      number: n.number,
      status: n.status,
      label: n.preexisting && n.preexisting !== n.spelling ? `${n.spelling} (${name})` : name,
      authority: [authors, year].filter(Boolean).join(" "),
      authors: authors || undefined,
      year,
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
    {
      name: query.name,
      realm: query.realm,
      authors: subject.authors,
      year: subject.year,
      parenthetical: subject.parenthetical,
    },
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

/** What a decision makes of a subject, if it changes anything. */
function decide(
  subject: Subject,
  source: Source,
  found: Candidate[],
  decision: Decision,
): Proposal | undefined {
  const existing = subject.linked.get(key(source.database, source.namespace));
  if ((existing ?? null) === decision.record) return undefined;
  const candidates = decision.record
    ? [
        found.find((c) => c.id === decision.record) ?? {
          id: decision.record,
          name: subject.query!.name,
        },
      ]
    : [];
  const reason = [
    decision.record ? (existing ? `replaces ${existing}` : "") : `none (removes ${existing})`,
    decision.note,
  ]
    .filter(Boolean)
    .join("; ");
  return { subject, source, verdict: "decided", candidates, reason };
}

const queryKey = (q: Query) => `${q.name}\u0000${q.realm ?? ""}`;

/** Looks each distinct name up in one database, in turn. */
async function run(
  source: Source,
  subjects: Subject[],
  decisions: Map<string, Decision>,
  used: Set<string>,
): Promise<{ proposals: Proposal[]; results: Map<string, Candidate[]> }> {
  const queries = new Map<string, Query>();
  for (const s of subjects) {
    if (s.query) queries.set(queryKey(s.query), s.query);
  }
  const results = new Map<string, Candidate[]>();
  const tag = source.database.toLowerCase();
  let done = 0;
  const failed: string[] = [];
  for (const [k, query] of queries) {
    // One that fails is left out, and asked again next time (failures aren't cached).
    try {
      results.set(k, await source.lookup(query, cachedFetch));
    } catch (error) {
      failed.push(query.name);
      console.warn(`  ${source.database}: ${query.name}: ${(error as Error).message}`);
    }
    if (++done % 250 === 0) console.log(`  ${source.database}: ${done} of ${queries.size} names`);
  }
  console.log(
    `  ${source.database}: done (${queries.size} names, ${sent.get(tag) ?? 0} requests` +
      `${failed.length ? `, ${failed.length} unanswered` : ""})`,
  );
  const proposals = subjects.flatMap((s) => {
    if (!s.query) return [];
    const found = results.get(queryKey(s.query));
    if (!found) return [];
    const k = decisionKey(source.database, decisionSubject(s));
    const decision = decisions.get(k);
    if (decision) used.add(k);
    const proposal = decision ? decide(s, source, found, decision) : judge(s, source, found);
    return proposal ? [proposal] : [];
  });
  return { proposals, results };
}

/** Whether a species specifier is extant, by what its records say. */
interface Extant {
  subject: Subject;
  extant: boolean | undefined;
  verdict: "extant" | "extinct" | "conflict" | "unknown" | "decided";
  /** What each database says: "PBDB extinct", "NCBI has it". */
  evidence: string[];
}

/** The databases whose records say whether a species is extant. */
const EXTANT_SOURCES = ["PBDB", "WoRMS", "OTOL", "NCBI"];

function judgeExtant(
  subjects: Subject[],
  runs: Map<Source, Map<string, Candidate[]>>,
  proposals: Proposal[],
  decisions: Map<string, ExtantDecision>,
): Extant[] {
  // The record each subject is linked to in each database, once this run's links are made.
  const linkedNow = new Map<string, string | null>();
  for (const p of proposals) {
    if (p.verdict === "sure" || p.verdict === "decided") {
      linkedNow.set(`${p.subject.id}\u0000${p.source.database}`, p.candidates[0]?.id ?? null);
    }
  }
  const used = new Set<string>();
  const judged = subjects
    .filter((s) => s.kind === "specifier" && s.extant == null && s.query)
    .map((subject): Extant => {
      const evidence: string[] = [];
      const says: boolean[] = [];
      for (const [source, results] of runs) {
        if (!EXTANT_SOURCES.includes(source.database)) continue;
        const k = `${subject.id}\u0000${source.database}`;
        const id = linkedNow.has(k)
          ? linkedNow.get(k)
          : subject.linked.get(key(source.database, source.namespace));
        if (!id) continue;
        if (source.database === "NCBI") {
          evidence.push("NCBI has it");
          says.push(true);
          continue;
        }
        const record = results.get(queryKey(subject.query!))?.find((c) => c.id === id);
        if (record?.extant === undefined) continue;
        evidence.push(`${source.database} ${record.extant ? "extant" : "extinct"}`);
        says.push(record.extant);
      }
      const decision = decisions.get(subject.query!.name);
      if (decision) {
        used.add(decision.species);
        return {
          subject,
          extant: decision.extant,
          verdict: "decided",
          evidence: [...evidence, decision.note ?? ""].filter(Boolean),
        };
      }
      const extant = says.includes(true);
      const extinct = says.includes(false);
      return {
        subject,
        extant: extant === extinct ? undefined : extant,
        verdict:
          extant && extinct ? "conflict" : extant ? "extant" : extinct ? "extinct" : "unknown",
        evidence,
      };
    });
  // A decision already applied finds its specifiers marked: only one for no specifier is stale.
  for (const s of subjects) if (s.kind === "specifier" && s.query) used.add(s.query.name);
  for (const species of decisions.keys()) {
    if (!used.has(species)) console.warn(`Decided extant for no specifier: ${species}`);
  }
  return judged;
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
  const extant = args.includes("--extant");
  const only = args
    .find((a) => a.startsWith("--only="))
    ?.slice("--only=".length)
    .split(",");
  if (!out) {
    console.error("Usage: regnum:taxa <out.csv> [--apply] [--only=GBIF,PBDB] [--extant]");
    process.exit(1);
  }
  const sources = SOURCES.filter((s) => !only || only.includes(s.database));
  if (extant && EXTANT_SOURCES.some((d) => !sources.some((s) => s.database === d))) {
    console.error(`--extant needs ${EXTANT_SOURCES.join(", ")}.`);
    process.exit(1);
  }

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
  const { decisions, extant: extantDecisions } = loadDecisions();
  const used = new Set<string>();
  const ran = await Promise.all(sources.map((s) => run(s, subjects, decisions, used)));
  const proposals = ran.flatMap((r) => r.proposals);
  for (const [k, d] of decisions) {
    if (!used.has(k) && sources.some((s) => s.database === d.database)) {
      console.warn(
        `Decided for nothing looked up: ${d.species ?? `#${d.number}`} in ${d.database}`,
      );
    }
  }

  const rows = proposals
    // Where something is linked already, only a different sure match, or doubts about the linked
    // record, are worth showing.
    .filter(
      (p) =>
        p.verdict === "differs" ||
        p.verdict === "questioned" ||
        p.verdict === "decided" ||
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
      (p.candidates.length ? p.candidates : [undefined]).map((c) =>
        csv([
          p.verdict,
          p.source.database,
          p.source.namespace,
          c?.id,
          c ? resolve(resolvers, p.source, c.id) : "",
          c ? [c.name, c.authorship].filter(Boolean).join(" ") : "",
          c?.note,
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
      `different from what is linked, ${count("questioned")} linked but doubtful, ` +
      `${count("decided")} decided otherwise. Not looked up: ${subjects.length - looked.length}.`,
  );
  for (const s of sources) {
    const mine = rows.filter((p) => p.source === s);
    console.log(
      `  ${s.database}: ${mine.filter((p) => p.verdict === "sure").length} sure, ` +
        `${mine.filter((p) => p.verdict === "decided").length} decided, ` +
        `${mine.filter((p) => p.verdict !== "sure" && p.verdict !== "decided").length} to check`,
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
    // Decisions replace or remove what is linked.
    let removed = 0;
    await db.transaction(async (tx) => {
      for (const p of rows.filter((p) => p.verdict === "decided")) {
        const namespaceId = namespaceIds.get(key(p.source.database, p.source.namespace))!;
        if (p.subject.kind === "specifier") {
          const gone = await tx
            .delete(t.specifierTaxonomicRecords)
            .where(
              and(
                eq(t.specifierTaxonomicRecords.specifierId, p.subject.id),
                eq(t.specifierTaxonomicRecords.namespaceId, namespaceId),
              ),
            )
            .returning({ id: t.specifierTaxonomicRecords.specifierId });
          if (p.candidates.length) {
            await tx
              .insert(t.specifierTaxonomicRecords)
              .values({ specifierId: p.subject.id, ...row(p) });
            added++;
          } else removed += gone.length;
        } else {
          const gone = await tx
            .delete(t.nameTaxonomicRecords)
            .where(
              and(
                eq(t.nameTaxonomicRecords.registrationId, p.subject.id),
                eq(t.nameTaxonomicRecords.namespaceId, namespaceId),
              ),
            )
            .returning({ id: t.nameTaxonomicRecords.registrationId });
          if (p.candidates.length) {
            await tx
              .insert(t.nameTaxonomicRecords)
              .values({ registrationId: p.subject.id, ...row(p) });
            added++;
          } else removed += gone.length;
        }
      }
    });
    console.log(`Linked ${added} records; removed ${removed}.`);
  }

  if (extant) {
    const judged = judgeExtant(
      subjects,
      new Map(sources.map((s, i) => [s, ran[i]!.results])),
      proposals,
      extantDecisions,
    ).sort(
      (a, b) =>
        a.verdict.localeCompare(b.verdict) ||
        a.subject.label.localeCompare(b.subject.label) ||
        (a.subject.number ?? 0) - (b.subject.number ?? 0),
    );
    const extantOut = out.replace(/\.csv$/, "") + ".extant.csv";
    writeFileSync(
      extantOut,
      [
        csv(["verdict", "evidence", "number", "status", "name", "authority", "id"]),
        ...judged.map((j) =>
          csv([
            j.verdict,
            j.evidence.join("; "),
            j.subject.number,
            j.subject.status,
            j.subject.label,
            j.subject.authority,
            j.subject.id,
          ]),
        ),
      ].join("\n") + "\n",
    );
    const tally = (v: Extant["verdict"]) => judged.filter((j) => j.verdict === v).length;
    console.log(
      `Wrote ${extantOut}: of ${judged.length} species specifiers RegNum leaves unmarked, ` +
        `${tally("extant")} extant, ${tally("extinct")} extinct, ${tally("decided")} decided, ` +
        `${tally("conflict")} disputed, ${tally("unknown")} unknown.`,
    );
    if (apply) {
      let marked = 0;
      await db.transaction(async (tx) => {
        for (const j of judged) {
          if (j.extant === undefined) continue;
          const updated = await tx
            .update(t.specifiers)
            .set({ extant: j.extant })
            .where(and(eq(t.specifiers.id, j.subject.id), isNull(t.specifiers.extant)))
            .returning({ id: t.specifiers.id });
          marked += updated.length;
        }
      });
      console.log(`Marked ${marked} specifiers extant or extinct.`);
    }
  }
  if (apply) {
    // Kept in the repository, so that regnum:import puts them back (taxa-links.ts).
    const saved = await saveHeld(db);
    console.log(
      `Saved ${saved.links} links and ${saved.marks} marks on public records to ` +
        `${path.relative(process.cwd(), LINKS_FILE)} and ${path.relative(process.cwd(), EXTANT_FILE)}.`,
    );
  }
  await db.$client.end();
}

await main();
