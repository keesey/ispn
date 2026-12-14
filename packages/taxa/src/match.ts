/**
 * Which record, if any, a taxonomic database's matches for a name are: the rules regnum:taxa
 * (tools/migrate) links by, and the submission form's "Find" suggests by.
 *
 * A match is "sure" when exactly one record has the name in the realm (zoological, botanical, …)
 * the name's code puts it in, and neither its year nor its authors, where the database gives
 * them, are other than the name's (no author in common); or when, among several, exactly one is
 * by just the name's authors, or else by some of them, or else from its year; or, failing that,
 * exactly one of those is the database's accepted name. Authors agree across abbreviations and
 * spellings: "L.", "Linné" and "von Linné" are Linnaeus, "DC." De Candolle, "Michx." Michaux,
 * "Forskål" Forsskål. Otherwise it is "doubtful", for someone to choose.
 */
import type { Candidate } from "./sources.ts";

/** Which rank-based code a name falls under, as far as telling homonyms apart goes. */
export type Realm = "zoological" | "botanical" | "bacterial" | "viral";

/** The realm of each rank-based code. */
export const REALMS: Record<string, Realm> = {
  ICZN: "zoological",
  ICNafp: "botanical",
  ICNCP: "botanical",
  ICNP: "bacterial",
  ICVCN: "viral",
};

/** For comparing names: without accents, quotes or case. */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[‘’'"]/g, "")
    .toLowerCase()
    .trim();

/** The first year in an authorship: "(Linnaeus, 1758)" → "1758", "Gray 1831b" → "1831". */
export const yearOf = (s: string | undefined) => /\b(1[5-9]\d\d|20\d\d)(?!\d)/.exec(s ?? "")?.[1];

/** A species name as databases spell it, from RegNum's "_Agama agama_" (none for oddities). */
export function speciesQueryName(label: string): string | undefined {
  const plain = label.replace(/[_‘’]/g, "").replace(/\s+/g, " ").trim();
  return /^[A-Z][\p{Ll}-]+ [\p{Ll}-]+( [\p{Ll}-]+)?$/u.test(plain) ? plain : undefined;
}

/** A clade name databases would have: one Latin word ("Testudininae"; not "Pan-Testudines"). */
export const cladeQueryName = (spelling: string) =>
  /^[A-Z][a-z]+$/.test(spelling) ? spelling : undefined;

/** What is known of the name being looked up. */
export interface Subject {
  name: string;
  realm?: Realm;
  /** A species' authors, or a preexisting name's, without the year. */
  authors?: string;
  year?: string;
  /** Whether a species' authority is in parentheses: whether it is in another genus now. */
  parenthetical?: boolean;
}

export interface Choice {
  verdict: "sure" | "doubtful";
  /** The one record, if sure; otherwise those to choose from. */
  candidates: Candidate[];
  /** Why: "the only one by Linnaeus of 3", "its year is 1830", "4 records". */
  reason: string;
}

const genus = (name: string) => fold(name.split(" ")[0]!);

/** Ranks a clade name is never at. */
const BELOW_GENUS =
  /^(species|subspecies|variety|form|forma|infraspecific name|unranked infraspecific)$/;

/** Which of a database's matches the subject is, if any has its name. */
export function choose(subject: Subject, found: Candidate[]): Choice | undefined {
  const clade = !subject.name.includes(" ");
  const seen = new Set<string>();
  const candidates = found.filter(
    (c) =>
      fold(c.name) === fold(subject.name) &&
      (!subject.realm || !c.realm || c.realm === subject.realm) &&
      // A record of a species (or below) by a clade's one word is a placeholder: "Thalattosuchia
      // sp.", a species of uncertain genus.
      !(clade && c.rank && BELOW_GENUS.test(c.rank)) &&
      !seen.has(c.id) &&
      seen.add(c.id),
  );
  if (!candidates.length) return undefined;
  const choice = (verdict: Choice["verdict"], chosen: Candidate[], reason: string): Choice => ({
    verdict,
    candidates: chosen,
    reason,
  });
  const yearClash = (c: Candidate) => {
    const year = yearOf(c.authorship);
    return Boolean(subject.year && year && year !== subject.year);
  };
  // A protonym in its original genus if the species is still in it (no parentheses), or in
  // another if it isn't. Not always: a genus's original spelling may differ ("Madrimosaurus",
  // later Machimosaurus).
  const fits = (c: Candidate) =>
    !c.original ||
    subject.parenthetical === undefined ||
    (genus(c.original) === genus(subject.name)) !== subject.parenthetical;
  if (candidates.length === 1) {
    const [c] = candidates as [Candidate];
    // A clade's authority varies between sources (coordinate names, disputed attributions,
    // emendations), so for one its authors and year only tell several records apart.
    if (clade) return choice("sure", candidates, "");
    if (!fits(c)) return choice("doubtful", candidates, `published as ${c.original}`);
    const agree = authorsAgree(subject.authors, c.authorship);
    // By the same authors, a different year is a slip in one source or the other (the only
    // record of "Pallas 1744" is Pallas 1774's), though one worth reporting.
    if (yearClash(c)) {
      return agree === "exactly" || agree === "yes"
        ? choice("sure", candidates, `its year is ${yearOf(c.authorship)}`)
        : choice("doubtful", candidates, `its year is ${yearOf(c.authorship)}`);
    }
    return agree === "no"
      ? choice("doubtful", candidates, `its authors are ${c.authorship}`)
      : choice("sure", candidates, "");
  }
  // Among several, never one whose authors are not the subject's, or whose year is not, unless
  // its authors are (a slip, as above), when they are known.
  const possible = candidates.filter((c) => {
    const agree = authorsAgree(subject.authors, c.authorship);
    return fits(c) && agree !== "no" && (!yearClash(c) || agree === "exactly" || agree === "yes");
  });
  // The one record by the subject's authors (or else from its year), or the one accepted one.
  const pick = (by: string, ...tiers: Candidate[][]) => {
    for (const tier of tiers) {
      if (tier.length === 1) {
        return choice("sure", tier, `the only one ${by} of ${candidates.length}`);
      }
      if (tier.length > 1) {
        const accepted = tier.filter((c) => /\baccepted\b/i.test(c.note ?? ""));
        if (accepted.length === 1) {
          return choice("sure", accepted, `the only accepted one ${by} of ${candidates.length}`);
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
  const inYear = (tier: Candidate[]) => tier.filter((c) => sameYear.includes(c));
  return (
    pick(
      `by ${subject.authors}`,
      inYear(byAuthors("exactly")),
      byAuthors("exactly"),
      inYear(byAuthors("yes")),
      byAuthors("yes"),
    ) ??
    pick(`from ${subject.year}`, sameYear) ??
    choice("doubtful", candidates, `${candidates.length} records`)
  );
}

type Agreement = "exactly" | "yes" | "no" | "unknown";

/** Other spellings of an author's name, as databases abbreviate or transliterate it. */
const AUTHOR_ALIASES: Record<string, string> = {
  l: "linnaeus",
  linn: "linnaeus",
  linne: "linnaeus",
  vonlinne: "linnaeus",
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
    .replace(/[äÄæÆ]/g, "ae")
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
export function authorsAgree(ours: string | undefined, theirs: string | undefined): Agreement {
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
