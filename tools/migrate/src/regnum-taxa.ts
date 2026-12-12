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
 * the name's code puts it in, and neither its year nor its authors, where the database gives
 * them, are other than the species' (no author in common); or when, among several, exactly one is
 * by just the species' authors, or else by some of them, or else from its year; or, failing that,
 * exactly one of those is the database's accepted name. Authors agree across abbreviations and
 * spellings: "L." and "Linné" are Linnaeus, "DC." De Candolle, "Michx." Michaux, "Forskål"
 * Forsskål. Otherwise it is "doubtful", for someone to check. "differs" is a sure match to a
 * record other than the one already linked; "questioned", a linked record now doubtful. A clade
 * name's realm is its preexisting name's code, or else the code its species specifiers all share.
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

/** For comparing names: without accents, quotes or case. */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[‘’'"]/g, "")
    .toLowerCase()
    .trim();

/** The first year in an authorship: "(Linnaeus, 1758)" → "1758", "Gray 1831b" → "1831". */
const yearOf = (s: string | undefined) => /\b(1[5-9]\d\d|20\d\d)(?!\d)/.exec(s ?? "")?.[1];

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
    if (verdict === "doubtful" && existing && chosen.some((c) => c.id === existing)) {
      return {
        subject,
        source,
        verdict: "questioned",
        candidates: chosen.filter((c) => c.id === existing),
        reason: `linked, but ${reason}`,
      };
    }
    return { subject, source, verdict, candidates: chosen, reason };
  };
  // Never one whose year or authors are not the subject's, when both are known.
  const yearClash = (c: Candidate) => {
    const year = yearOf(c.authorship);
    return Boolean(subject.year && year && year !== subject.year);
  };
  if (candidates.length === 1) {
    const [c] = candidates as [Candidate];
    if (yearClash(c))
      return proposal("doubtful", candidates, `its year is ${yearOf(c.authorship)}`);
    return authorsAgree(subject.authors, c.authorship) === "no"
      ? proposal("doubtful", candidates, `its authors are ${c.authorship}`)
      : proposal("sure", candidates, "");
  }
  const possible = candidates.filter(
    (c) => !yearClash(c) && authorsAgree(subject.authors, c.authorship) !== "no",
  );
  // The one record by the subject's authors (or else from its year), or the one accepted one.
  const pick = (by: string, ...tiers: Candidate[][]) => {
    for (const tier of tiers) {
      if (tier.length === 1) {
        return proposal("sure", tier, `the only one ${by} of ${candidates.length}`);
      }
      if (tier.length > 1) {
        const accepted = tier.filter((c) => /\baccepted\b/i.test(c.note ?? ""));
        if (accepted.length === 1) {
          return proposal("sure", accepted, `the only accepted one ${by} of ${candidates.length}`);
        }
        return undefined;
      }
    }
    return undefined;
  };
  const byAuthors = (strength: Agreement) =>
    possible.filter((c) => authorsAgree(subject.authors, c.authorship) === strength);
  const sameYear = subject.year
    ? possible.filter((c) => yearOf(c.authorship) === subject.year)
    : [];
  return (
    pick(`by ${subject.authors}`, byAuthors("exactly"), byAuthors("yes")) ??
    pick(`from ${subject.year}`, sameYear) ??
    proposal("doubtful", candidates, `${candidates.length} records`)
  );
}

type Agreement = "exactly" | "yes" | "no" | "unknown";

/** Other spellings of an author's name, as databases abbreviate or transliterate it. */
const AUTHOR_ALIASES: Record<string, string> = {
  l: "linnaeus",
  linn: "linnaeus",
  linne: "linnaeus",
  dc: "decandolle",
};

/** Words that join or qualify authors rather than name them. */
const NOT_AUTHORS = new Set("ex et and al emend non nom sensu".split(" "));

/** Particles, which belong to the name after them: "De Candolle", "de la Beche", "D' Arcy". */
const PARTICLES = /\b(d|da|dalla|de|del|della|di|du|la|le|van|von|der|den|ten|ter)\s+(?=[a-z])/g;
const PARTICLE = /^(d|da|dalla|de|del|della|di|du|la|le|van|von|der|den|ten|ter)+(?=[a-z]{4})/;

/** An author list's names, as comparable words: "A.DC." → decandolle; "Ørsted" → oersted. */
function authorWords(authors: string): string[] {
  return authors
    .replace(/[äÄ]/g, "ae")
    .replace(/[öÖøØ]/g, "oe")
    .replace(/[üÜ]/g, "ue")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[‘’'`]/g, "")
    .toLowerCase()
    .replace(PARTICLES, "$1")
    .split(/[^a-z]+/)
    .map((w) => AUTHOR_ALIASES[w] ?? w)
    .filter((w) => (w.length > 1 || w === "linnaeus") && !NOT_AUTHORS.has(w));
}

/**
 * An authorship's authors, split into the basionym's (in parentheses) and the name's own, without
 * a year, a note in brackets ("[auct. misspelling]"), or the work's authors after "in": "(L.)
 * R.Br." → [l], [r, br]; "Boulenger in Beneden, 1881" → [], [boulenger].
 */
function authorship(s: string) {
  const plain = s.replace(/\[[^\]]*\]/g, "").replace(/\d{4}/g, "");
  const cut = (part: string) => part.replace(/\bin\b.*$/s, "");
  const basionym = /\(([^)]*)\)/.exec(plain)?.[1] ?? "";
  const own = plain.replace(/\([^)]*\)/g, "");
  return {
    basionym: authorWords(cut(basionym)),
    own: authorWords(cut(own)),
    etAl: /\bet al\b/.test(plain),
  };
}

/**
 * Whether two spellings of an author are the same author: equal, an abbreviation ("Michx." of
 * Michaux, "Trevis." of Trevisan), or one letter off ("Forskål", "Forsskål"), with or without a
 * particle ("de Blainville", "Blainville").
 */
const sameAuthor = (a: string, b: string) =>
  similar(a, b) || similar(a.replace(PARTICLE, ""), b.replace(PARTICLE, ""));

function similar(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  if (short[0] === long[0] && isSubsequence(short, long)) return true;
  return short.length >= 5 && editDistance(a, b) <= 1;
}

const isSubsequence = (short: string, long: string) => {
  let i = 0;
  for (const c of long) if (c === short[i]) i++;
  return i === short.length;
};

/** Edits (insertions, deletions, substitutions, swaps of neighbors) between two words. */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i]![j] = Math.min(
        d[i - 1]![j]! + 1,
        d[i]![j - 1]! + 1,
        d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
      }
    }
  }
  return d[a.length]![b.length]!;
}

const overlap = (a: string[], b: string[]) => a.some((x) => b.some((y) => sameAuthor(x, y)));
const covers = (a: string[], b: string[]) => b.every((y) => a.some((x) => sameAuthor(x, y)));

/**
 * Whether a database's authorship is by RegNum's authors: "no" when they have no author in common
 * (comparing the names' own authors, not their basionyms', when both cite both); "exactly"
 * when each has all of the other's; "yes" otherwise, as when one lists fewer ("Wang et al.",
 * "F.Schmidt" for "F. Schmidt ex Maxim."); "unknown" when either has none.
 */
function authorsAgree(ours: string | undefined, theirs: string | undefined): Agreement {
  const a = authorship(ours ?? "");
  const b = authorship(theirs ?? "");
  const allA = [...a.basionym, ...a.own];
  const allB = [...b.basionym, ...b.own];
  if (!allA.length || !allB.length) return "unknown";
  // Compare the names' own authors, unless one cites a basionym's author and the other doesn't: a
  // zoological "Engelmann" is the "(Engelmann) Penard" of a database following a combination.
  const agree =
    a.own.length && b.own.length && !a.basionym.length === !b.basionym.length
      ? overlap(a.own, b.own)
      : overlap(allA, allB);
  if (!agree) return "no";
  return !a.etAl && !b.etAl && covers(allA, allB) && covers(allB, allA) ? "exactly" : "yes";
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
