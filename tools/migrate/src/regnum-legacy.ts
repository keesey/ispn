/**
 * Converts the old RegNum database's submissions (read from its dump by regnum-dump.ts) into the
 * data model (packages/regnum-schema).
 *
 * Authors, citations and specifiers are Ruby-serialized YAML in text columns, some wrapped in
 * Rails objects (ActionController::Parameters). Values are tidied mechanically on the way in
 * (spaces, suffixes, the botanical code's current name); anything needing judgement is left to
 * a corrections file, so that every rule here can be rerun against a fresh dump.
 *
 * The old database recorded only some of each definition's specifiers (often just the first),
 * but its `abbreviation` column lists every species, and the definition text gives their
 * authors and years: `backfillSpecifiers` restores the missing ones from those.
 */
import type {
  DefinitionType,
  ExternalLink,
  PersonName,
  Publication,
  RankBasedCode,
  ReferencePhylogeny,
  Registration,
  RegistrationStatus,
  SpeciesSpecifier,
  Specifier,
  StatusEvent,
} from "../../../packages/regnum-schema/src/model.ts";
import { CLADE_CATEGORY } from "../../../packages/regnum-schema/src/model.ts";
import { parse as parseYaml, type CollectionTag } from "yaml";
import type { Row } from "./regnum-dump.ts";
import { recordsFromLinks } from "../../../packages/regnum-schema/src/links.ts";

// ── YAML ───────────────────────────────────────────────────────────────────────────────────

/** Ruby's tags for Rails hashes: read as plain maps. */
const RUBY_TAGS: CollectionTag[] = [
  "!ruby/hash:ActiveSupport::HashWithIndifferentAccess",
  "!ruby/hash-with-ivars:ActionController::Parameters",
  "!ruby/object:ActionController::Parameters",
].map((tag) => ({ tag, collection: "map", resolve: (map) => map }));

/** Rails' ActionController::Parameters wrap their values in `parameters` or `elements`. */
function unwrap(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(unwrap);
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    if ("parameters" in object && "permitted" in object) return unwrap(object.parameters);
    if ("elements" in object && "ivars" in object) return unwrap(object.elements);
    return Object.fromEntries(Object.entries(object).map(([k, v]) => [k, unwrap(v)]));
  }
  return value;
}

function yaml<T>(text: string | null | undefined): T | undefined {
  return text ? (unwrap(parseYaml(text, { customTags: RUBY_TAGS })) as T) : undefined;
}

// ── Legacy shapes ──────────────────────────────────────────────────────────────────────────

interface LegacyPerson {
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
}

interface LegacyCitation {
  citation_type?: "journal" | "book" | "book_section";
  authors?: LegacyPerson[];
  editors?: LegacyPerson[];
  series_editors?: LegacyPerson[];
  title?: string;
  section_title?: string;
  publisher?: string;
  figure?: string;
  year?: string;
  edition?: string;
  number?: string;
  journal?: string;
  city?: string;
  volume?: string;
  pages?: string;
  doi?: string;
  url?: string;
  /** ISBN or ISSN. */
  isbn?: string;
}

interface LegacyCitations {
  /** The protologue. */
  definitional?: LegacyCitation;
  preexisting?: LegacyCitation;
  primary_phylogeny?: LegacyCitation;
  /** Further reference phylogenies. */
  phylogeny?: LegacyCitation[] | null;
}

interface LegacySpecifier {
  specifier_type?: "species" | "crown" | "apomorphy" | "specimen";
  /** "internal extant", "external extinct", … */
  specifier_kind?: string;
  specifier_name?: string;
  authors?: LegacyPerson[];
  specifier_year?: string;
  specifier_code?: string;
  specifier_character_name?: string;
  specifier_character_description?: string;
  /** "regnum_id=220" */
  specifier_crown_link?: string;
  specifier_url?: string;
  specimen_description?: string;
  collection_number?: string;
  ncbi_id?: string;
  ubio_id?: string;
  treebase_id?: string;
}

// ── Tidying ────────────────────────────────────────────────────────────────────────────────

/** Trims and collapses spaces; empty becomes undefined. */
function text(value: unknown): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const result = String(value).replace(/\s+/g, " ").trim();
  return result || undefined;
}

/**
 * Text in paragraphs, separated by blank lines, each tidied as by `text`. A line break starts a
 * paragraph where it is doubled, follows the end of a sentence or clause (". ", ": ", ")") or
 * precedes an indent; elsewhere it is a line wrapped in the old form, and becomes a space. So does
 * a section heading run into the text after a sentence ("… lineages. Synonyms: …").
 */
function paragraphs(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const result = value
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t]*\n\s*|(?<=[.:;!?)\]}”"])[ \t]*\n|\n(?=\t)/)
    .flatMap((p) => p.split(SECTION))
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n");
  return result || undefined;
}

/** The space before a section heading that follows a sentence: ". Etymology:". */
const SECTION =
  /(?<=[.)\]])\s+(?=(?:Etymology|Synonyms?|Synonymy|Composition|(?:Syn)?apomorphies|(?:Morphological )?[Dd]escription|Diagnosis|Comments?|Remarks|Notes?|References|REFERENCES|Reference phylogeny)\s*:)/;

/** Name suffixes the old forms put after the surname: "Schulte, II". */
const SUFFIX = /,\s*(Jr\.?|Sr\.?|II|III|IV)$/;

function person(p: LegacyPerson): PersonName | undefined {
  let family = text(p.last_name);
  if (!family) return undefined;
  const given = [text(p.first_name), text(p.middle_name)].filter(Boolean).join(" ");
  const suffix = family.match(SUFFIX)?.[1];
  if (suffix) family = family.replace(SUFFIX, "");
  return { family, ...(given ? { given } : {}), ...(suffix ? { suffix } : {}) };
}

function people(list: LegacyPerson[] | undefined): PersonName[] {
  return (list ?? []).map(person).filter((p) => p !== undefined);
}

/** A species name's authors, by family name: "Linnaeus", "Smith & Jones", "Smith, Jones & Lee". */
function authority(list: PersonName[]): string {
  const names = list.map((p) => (p.suffix ? `${p.family}, ${p.suffix}` : p.family));
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} & ${names.at(-1)}` : (names[0] ?? "");
}

/** The botanical code was the ICBN until 2011; its names now fall under the ICNafp. */
function code(value: string | null | undefined): RankBasedCode | undefined {
  const codes: Record<string, RankBasedCode> = {
    ICZN: "ICZN",
    ICBN: "ICNafp",
    ICNAFP: "ICNafp",
    ICNP: "ICNP",
    ICVCN: "ICVCN",
    ICNCP: "ICNCP",
  };
  return codes[text(value)?.toUpperCase() ?? ""];
}

/** "1871a": a year and a letter telling apart works of the same authors and year. */
function dateOf(year: string | undefined): Pick<Publication, "date" | "yearSuffix"> {
  const match = text(year)?.match(/^(\d{4})([a-z])?$/);
  return match ? { date: match[1], ...(match[2] ? { yearSuffix: match[2] } : {}) } : {};
}

/** Whether a citation has anything in it: the old forms saved empty ones. */
function filled(c: LegacyCitation | undefined | null): c is LegacyCitation {
  return (
    !!c &&
    !!(
      text(c.title) ||
      text(c.section_title) ||
      text(c.journal) ||
      text(c.doi) ||
      people(c.authors).length
    )
  );
}

const ISSN = /\b\d{4}[-–]?\d{3}[\dXx]\b/g;

/**
 * The old `isbn` field, which held ISSNs as well (in fact only ISSNs): an ISSN if it has one,
 * hyphenated ("16156102" is 1615-6102); otherwise an ISBN. Several ISSNs, with their labels
 * ("1175-5326 (Print Edition) & 1175-5334 (Online Edition)"), stay as entered.
 */
function standardNumber(value: string | undefined): { isbn?: string; issn?: string } {
  const entered = text(value);
  if (!entered) return {};
  const issns = entered.match(ISSN);
  if (!issns) return { isbn: entered };
  const hyphenated = (issn: string) =>
    issn
      .replace(/[-–]/, "")
      .replace(/^(\d{4})(\d{3}[\dX])$/i, "$1-$2")
      .toUpperCase();
  return {
    issn: issns.length === 1 ? hyphenated(issns[0]!) : entered.replace(ISSN, hyphenated),
  };
}

function publication(c: LegacyCitation): Publication {
  const chapter = c.citation_type === "book_section";
  // A chapter without its own title is cited by the book's title alone.
  const title = chapter ? text(c.section_title) : text(c.title);
  const articleNumber = text(c.pages) ? undefined : text(c.volume)?.match(/^(\d+)\/(\d+)$/);
  const optional = {
    bookTitle: chapter ? text(c.title) : undefined,
    journal: text(c.journal),
    // "16/236": volume 16, article 236, as online journals number them.
    volume: articleNumber?.[1] ?? text(c.volume),
    issue: text(c.number),
    edition: text(c.edition),
    publisher: text(c.publisher),
    place: text(c.city),
    pages: text(c.pages) ?? articleNumber?.[2],
    doi: text(c.doi)
      ?.replace(/^(doi:\s*)?(https?:\/\/)?(dx\.)?doi\.org\//i, "")
      .replace(/\.$/, ""),
    url: text(c.url),
    ...standardNumber(c.isbn),
  };
  const editors = people(c.editors);
  const seriesEditors = people(c.series_editors);
  return {
    type: c.citation_type === "journal" ? "article" : chapter ? "chapter" : "book",
    authors: people(c.authors),
    ...dateOf(c.year),
    title: title ?? "",
    ...(editors.length ? { editors } : {}),
    ...(seriesEditors.length ? { seriesEditors } : {}),
    ...Object.fromEntries(Object.entries(optional).filter(([, v]) => v !== undefined)),
  };
}

/** Whether the protologue's "year" says it isn't out yet: "Submitted", "in review", "in prep". */
function unpublished(c: LegacyCitation | undefined): boolean {
  return /^(submitted|in review|in prep|in press|accepted)/i.test(text(c?.year) ?? "");
}

// ── Definitions and specifiers ─────────────────────────────────────────────────────────────

const DEFINITION_TYPES: Record<string, DefinitionType> = {
  "minimum-clade_standard": "minimum-clade",
  "maximum-clade_standard": "maximum-clade",
  "apomorphy-based_standard": "apomorphy-based",
  "minimum-crown-clade": "minimum-crown-clade",
  "maximum-crown-clade": "maximum-crown-clade",
  "apomorphy-modified_crown_clade": "apomorphy-modified-crown-clade",
  "maximum-total-clade": "maximum-total-clade",
  "crown-based_total_clade": "crown-based-total-clade",
  "minimum-clade_directly_specified_ancestor": "directly-specified-ancestor",
};

function links(s: LegacySpecifier): ExternalLink[] {
  const ncbi = text(s.ncbi_id);
  const ubio = text(s.ubio_id);
  const treebase = text(s.treebase_id);
  const url = text(s.specifier_url);
  return [
    ...(ncbi
      ? [
          {
            source: "ncbi" as const,
            id: ncbi,
            url: `https://www.ncbi.nlm.nih.gov/Taxonomy/Browser/wwwtax.cgi?id=${ncbi}`,
          },
        ]
      : []),
    ...(ubio ? [{ source: "ubio" as const, id: ubio }] : []),
    ...(treebase ? [{ source: "treebase" as const, id: treebase }] : []),
    ...(url ? [{ source: "other" as const, url }] : []),
  ];
}

/**
 * The old site's specifier rows. An apomorphy row names both the character and the species that
 * has it ("Seeds" in Magnolia tripetala); under Art. 11.1 those are two specifiers.
 */
function specifiers(s: LegacySpecifier): Specifier[] {
  const kind = text(s.specifier_kind) ?? "";
  const role = kind.startsWith("external") ? "external" : "internal";
  const extant = /extant/.test(kind) ? true : /extinct/.test(kind) ? false : undefined;
  const base = { role, ...(extant === undefined ? {} : { extant }) } as const;
  const raw = text(s.specifier_name);
  const name = raw && speciesName(raw);
  // An authority written into the old name ("Dolichopoda linderi (Dufour, 1861)") fills in
  // authors and year where the old fields are empty.
  const speciesCode = code(s.specifier_code);
  const named = raw && name && raw !== name ? authorityAfter(raw, name, speciesCode) : undefined;
  const species: SpeciesSpecifier[] = name
    ? [
        {
          kind: "species",
          name,
          authors: authority(people(s.authors)) || named?.authors || "",
          year: text(s.specifier_year) || named?.year || "",
          ...(named?.parenthetical || (raw && recombined(raw, speciesCode))
            ? { parenthetical: true }
            : {}),
          ...(speciesCode ? { code: speciesCode } : {}),
          ...base,
          links: links(s),
          ...(recordsFromLinks(links(s)) ? { taxonomicRecords: recordsFromLinks(links(s)) } : {}),
        },
      ]
    : [];
  switch (s.specifier_type) {
    case "apomorphy": {
      const character = text(s.specifier_character_name);
      return [
        {
          kind: "apomorphy",
          ...(character ? { name: character } : {}),
          description: text(s.specifier_character_description) ?? character ?? "",
          role: "internal",
          links: [],
        },
        ...species.map((sp) => ({ ...sp, role: "internal" as const })),
      ];
    }
    case "specimen":
      return [
        {
          kind: "specimen",
          ...base,
          ...(text(s.specimen_description) ? { description: text(s.specimen_description) } : {}),
          ...(text(s.collection_number) ? { collectionData: text(s.collection_number) } : {}),
          links: links(s),
        },
      ];
    default:
      return species;
  }
}

/** "Chamaeleo (originally Lacerta) chamaeleon" → "Chamaeleo chamaeleon". */
function binomial(name: string): string {
  return name
    .replace(/\(originally [^)]*\)/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The specifiers with each species once. The old database stored an apomorphy together with the
 * species that has it, so a species that is also a specifier of its own, or has several of the
 * apomorphies, appears more than once. Repeats of the same species in the same role are merged
 * into the first, filling in what it lacks (often the governing code).
 */
function withoutRepeats(list: Specifier[]): Specifier[] {
  const kept: Specifier[] = [];
  for (const s of list) {
    const first =
      s.kind === "species"
        ? kept.find(
            (k): k is SpeciesSpecifier =>
              k.kind === "species" &&
              k.role === s.role &&
              speciesName(k.name).toLowerCase() === speciesName(s.name).toLowerCase(),
          )
        : undefined;
    if (!first || s.kind !== "species") {
      kept.push(s);
      continue;
    }
    first.authors ||= s.authors;
    first.year ||= s.year;
    first.code ??= s.code;
    first.extant ??= s.extant;
    if (s.parenthetical) first.parenthetical = true;
  }
  return kept;
}

/**
 * A specifier's species name as the current combination, without the original genus or an
 * authority: "Gallus (originally Phasianus) gallus" and "Chelus (orig. Testudo) fimbriata" →
 * "Gallus gallus", "Chelus fimbriata"; "Fringilla domestica (now Passer domesticus)" → "Passer
 * domesticus"; "Loxia (now Colius) colius" → "Colius colius"; "Dolichopoda linderi (Dufour,
 * 1861)" → "Dolichopoda linderi". A name followed by anything but an authority is kept whole.
 */
export function speciesName(raw: string): string {
  let name = raw.replace(/_/g, "").replace(/\s+/g, " ").trim();
  const now = name.match(/\(now ([^)]+)\)/);
  if (now) {
    const current = now[1]!.trim();
    name = current.includes(" ")
      ? current // the whole current combination
      : name
          .replace(/^\S+(.*)\(now [^)]+\)/, `${current}$1`)
          .replace(/\s+/g, " ")
          .trim(); // a new genus
  }
  // The original genus, between genus and epithet.
  name = name.replace(/^(\p{Lu}\p{Ll}+)\s+\([^)]*\)\s+(?=\p{Ll})/u, "$1 ");
  const [genus, ...rest] = name.split(" ");
  const end = rest.findIndex((word) => !/^[\p{Ll}-]+$/u.test(word));
  const epithets = end < 0 ? rest : rest.slice(0, end);
  const after = end < 0 ? "" : rest.slice(end).join(" ");
  // What follows may be only an authority: names, "&", years, parentheses around them.
  const onlyAuthority = !/[;:]/.test(after) && !/\d/.test(after.replace(/\b\d{4}[a-z]?\b/g, ""));
  return onlyAuthority && epithets.length ? [genus, ...epithets].join(" ") : name;
}

/**
 * Whether an old name shows that the species is no longer in its original genus, so that under
 * the zoological code its authority is cited in parentheses (ICZN Art. 51.3): "Gallus
 * (originally Phasianus) gallus", "Fringilla domestica (now Passer domesticus)".
 */
function recombined(raw: string, speciesCode: RankBasedCode | undefined): boolean {
  if (speciesCode !== "ICZN") return false;
  const plain = raw.replace(/_/g, "");
  const now = plain.match(/^(\p{Lu}\p{Ll}+).*\(now (\p{Lu}\p{Ll}+)/u);
  return (
    /^\p{Lu}\p{Ll}+\s+\((?:originally |orig\. )?\p{Lu}\p{Ll}+\)\s+\p{Ll}/u.test(plain) ||
    (!!now && now[1] !== now[2])
  );
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Lowercase words allowed in an authority: name particles, "ex", "in", "et", "f.". */
const PARTICLES = new Set([
  "de",
  "da",
  "del",
  "der",
  "den",
  "di",
  "du",
  "van",
  "von",
  "le",
  "la",
  "ex",
  "in",
  "et",
  "al.",
  "f.",
  "fil.",
  "d'",
]);

/** A species' authority: authors and year, and whether it is cited in parentheses. */
export interface Authority {
  authors: string;
  year: string;
  parenthetical?: boolean;
}

/**
 * Whether a parenthesis before an authority holds a botanical basionym author ("(Jacquin) A. de
 * Candolle") rather than a taxon ("(Aves)", "(Squamata)"): under the botanical code, or else
 * when it doesn't look like a taxon name.
 */
function basionym(inner: string, code: RankBasedCode | undefined): boolean {
  if (code === "ICNafp") return true;
  if (code) return false;
  return !/^\p{Lu}\p{Ll}+(?:a|ae|i|es)$/u.test(inner.trim()) && !RANK_ENDINGS.test(inner.trim());
}

/**
 * A species' authority from the definition text right after its name: "Linnaeus 1758",
 * "(Linnaeus 1758)" (in parentheses: not the original combination), "(Jacquin) A. de Candolle
 * 1830" (a botanical basionym author), "(Aves) (Linnaeus 1758)" (after a taxon), "Soriano" (no
 * year, as often in botany).
 */
export function authorityAfter(
  definition: string,
  name: string,
  code?: RankBasedCode,
): Authority | undefined {
  // Genus and epithets, allowing "(originally …)" or a subgenus between them.
  const words = binomial(name).split(" ").map(escape);
  const pattern = new RegExp(`\\b${words.join("\\s+(?:\\([^)]*\\)\\s+)?")}\\b`, "i");
  const match = pattern.exec(definition);
  if (!match) return undefined;
  const rest = definition.slice(match.index + match[0].length, match.index + match[0].length + 160);

  // (Linnaeus 1758), or after a taxon: (Aves) (Linnaeus 1758)
  const enclosed = rest.match(/^\s*(?:\([^()\d]*\)\s*)?\(([^()\d]+?),?\s+(\d{4}[a-z]?)\)/);
  const enclosedAuthors = enclosed && authorsIn(enclosed[1]!);
  if (enclosedAuthors)
    return { authors: enclosedAuthors, year: enclosed![2]!, parenthetical: true };

  // A parenthesis first: a basionym author, kept, or a taxon, skipped.
  const lead = rest.match(/^\s*\(([^()]*)\)\s*/);
  const prefix = lead && basionym(lead[1]!, code) ? `(${lead[1]!.trim()}) ` : "";
  const after = lead ? rest.slice(lead[0].length) : rest;

  // Linnaeus 1759, Cope 1872b, Linnaeus,1758, Cuvier in Cuvier and Valenciennes (1829)
  const dated = after.match(/^\s*([^()\d;:]+?)(?:,\s*|\s+)\(?(\d{4}[a-z]?)\b/);
  const withYear = dated && authorsIn(dated[1]!);
  if (withYear) return { authors: prefix + withYear, year: dated![2]! };
  // Botanical citations often give no year: "Benthamiella skottsbergii Soriano, and …". The
  // authors are then the capitalized names (and "&", "ex", "f.") before the next punctuation.
  const undated = after.match(
    /^\s*((?:\p{Lu}[\p{L}'’.-]*)(?:,?\s+(?:\p{Lu}[\p{L}'’.-]*|&|ex|et|f\.|fil\.|in))*)(?=\s*(?:[,;(]|\.?$|\.\s|\s(?:and|or|but|nor|not)\b))/u,
  );
  const withoutYear = undated && authorsIn(undated[1]!.replace(/\s+(?:&|ex|et|in)$/, ""));
  return withoutYear ? { authors: prefix + withoutYear, year: "" } : undefined;
}

/** Whether two authorities share a surname, ignoring a basionym author. */
function sameAuthors(a: string, b: string): boolean {
  // Surnames: words of three letters or more, outside a basionym's parentheses.
  const surnames = (text: string) =>
    new Set(
      text
        .replace(/^\([^)]*\)\s*/, "")
        .toLowerCase()
        .split(/[\s,&.]+/)
        .filter((word) => word.length > 2),
    );
  if (!b) return true;
  const theirs = surnames(b);
  return [...surnames(a)].some((word) => theirs.has(word));
}

/** An authority as the other specifiers write it ("Shear & Dodge"), if it looks like one. */
function authorsIn(text: string): string | undefined {
  const authors = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/,? and (?=\p{Lu})/gu, " & ");
  const lowercase = authors.split(/[\s,&]+/).filter((w) => /^[a-z]/.test(w) && !PARTICLES.has(w));
  return authors && authors.length <= 80 && !lowercase.length ? authors : undefined;
}

/** The species named in the old `abbreviation` column, with the side of "~" each is on. */
function abbreviated(abbreviation: string): { name: string; role: "internal" | "external" }[] {
  // Some end with an editor's note: "… Mazus japonicus TODO: finalize definition".
  const [internal = "", external = ""] = abbreviation.replace(/\s*\bTODO\b.*$/s, "").split("~");
  const names = (part: string) =>
    part
      .replace(/^\s*>\s*/, "")
      .split(/\s*(?:&|\bV\b)\s*/)
      .map((entry) => entry.match(/\S\(([^)]*)\)\s*$/)?.[1] ?? entry) // Seeds(Magnolia tripetala)
      // As written, "(originally …)" and all: it shows whether the name was recombined.
      .map((entry) => entry.replace(/\s+/g, " ").trim())
      .filter((entry) => /^[A-Z][a-z]+ [a-z-]+/.test(speciesName(entry)));
  return [
    ...names(internal).map((name) => ({ name, role: "internal" as const })),
    ...names(external).map((name) => ({ name, role: "external" as const })),
  ];
}

/** What the definition says about a species' role: after "but not", it is external. */
function roleIn(definition: string, name: string): "internal" | "external" | undefined {
  const words = binomial(name).split(" ").map(escape);
  const at = definition.search(new RegExp(words.join("\\s+(?:\\([^)]*\\)\\s+)?"), "i"));
  if (at < 0) return undefined;
  // "but not …", "excluding …", or "closer to A than to B", "… with A than with B".
  const not = definition.search(
    /\b(but|and|or) not\b|\bexcluding\b|\bexclusive of\b|\bthan (to|with)\b/i,
  );
  if (not < 0) return "internal";
  return at > not ? "external" : "internal";
}

/** Replaces only outside the parts already in italics (`_…_`). */
export function outsideItalics(text: string, replace: (plain: string) => string): string {
  return text
    .split(/(_[^_]+_)/)
    .map((part, i) => (i % 2 ? part : replace(part)))
    .join("");
}

/**
 * Italicizes the species named in a definition, which the old database stored as plain text:
 * "_Leiolepis guttata_ Cuvier 1829". Where "(originally …)" or a subgenus comes between genus
 * and epithet, each Latin name is italicized on its own: "_Agama_ (originally _Lacerta_) _agama_".
 */
export function italicizeSpecies(text: string, species: string[]): string {
  // The genus and the lowercase epithets after it: some old names trail their authors.
  const names = [
    ...new Set(
      species.map((name) => {
        // Without any parenthesis: "(originally …)", "(orig. …)", a subgenus.
        const [genus, ...rest] = name
          .replace(/_/g, "")
          .replace(/\([^)]*\)/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .split(" ");
        const end = rest.findIndex((w) => !/^[\p{Ll}-]+$/u.test(w));
        const epithets = end < 0 ? rest : rest.slice(0, end);
        return [genus, ...epithets].join(" ");
      }),
    ),
  ]
    // A genus is capitalized: not "the specimens of …", a specimen entered as a species (557).
    .filter((name) => name.includes(" ") && /^\P{L}*\p{Lu}/u.test(name))
    // Longest first, so "Homo sapiens neanderthalensis" isn't cut short by "Homo sapiens".
    .sort((a, b) => b.length - a.length);
  let result = text;
  for (const name of names) {
    const [genus, ...epithets] = name.split(" ").map(escape);
    // A parenthesis is allowed only after the genus: "(originally Lacerta)", a subgenus.
    const pattern = new RegExp(
      `(?<![\\p{L}_-])${genus}(\\s+\\([^)]*\\))?\\s+${epithets.join("\\s+")}(?![\\p{L}_-])`,
      "gu",
    );
    result = outsideItalics(result, (plain) => plain.replace(pattern, italicName));
  }
  // The same species with its genus abbreviated, as a definition names it again: "B. appendiculata".
  for (const name of names) {
    const [genus, ...epithets] = name.split(" ");
    const pattern = new RegExp(
      `(?<![\\p{L}_.-])${escape(genus!.charAt(0))}\\.\\s+${epithets.map(escape).join("\\s+")}(?![\\p{L}_-])`,
      "gu",
    );
    result = outsideItalics(result, (plain) => plain.replace(pattern, (match) => `_${match}_`));
  }
  return result;
}

/** A species name in italics; with a parenthesis, each Latin name on its own. */
function italicName(match: string): string {
  return /\(/.test(match)
    ? match
        // Each Latin word outside the parentheses, and the genus names inside them.
        .replace(
          /\(([^)]*)\)/g,
          (_, inner: string) => `(${inner.replace(/\b(?!originally\b)([A-Z][a-z]+)\b/g, "_$1_")})`,
        )
        .replace(/(^|\s)([\p{L}-]+)(?=\s|$)/gu, "$1_$2_")
    : `_${match}_`;
}

/** The number of single-letter edits between two words. */
function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length]!;
}

/**
 * Italicizes species that a definition spells slightly differently from the record's own
 * specifiers ("Anhanguera blittersdorfii" for blittersdorffi, "Dsungaripterus" for the
 * specifier's "Dsugaripterus"): genus and epithet together within two letters of one.
 */
export function italicizeNearSpecies(text: string, species: string[]): string {
  const known = knownSpecies(species);
  if (!known.length) return text;
  return outsideItalics(text, (plain) =>
    plain.replace(NEAR_PATTERN, (match, genus: string, _paren, epithet: string) =>
      nearest(genus, epithet, known) ? italicName(match) : match,
    ),
  );
}

/** "Genus epithet", allowing a parenthesis between: the shape of a species name in a definition. */
const NEAR_PATTERN =
  /(?<![\p{L}_-])(\p{Lu}\p{Ll}+)(\s+\([^)]*\))?\s+(\p{Ll}[\p{Ll}-]+)(?![\p{L}_-])/gu;

function knownSpecies(species: string[]): { name: string; genus: string; epithet: string }[] {
  return species.flatMap((raw) => {
    const name = speciesName(raw);
    const [genus, epithet] = name.toLowerCase().split(" ");
    return genus && epithet ? [{ name, genus, epithet }] : [];
  });
}

/** The specifier a "Genus epithet" matches or nearly matches: within two letters in all. */
function nearest(
  genus: string,
  epithet: string,
  known: { name: string; genus: string; epithet: string }[],
): { name: string; exact: boolean } | undefined {
  // An exact match first, so "Solanum etuberosum" isn't taken for "Solanum tuberosum".
  const exact = known.find((k) => k.genus === genus.toLowerCase() && k.epithet === epithet);
  if (exact) return { name: exact.name, exact: true };
  for (const k of known) {
    const g = distance(genus.toLowerCase(), k.genus);
    const e = distance(epithet, k.epithet);
    // Not a different species of the same genus: the epithets must be alike too.
    if (g + e <= 2 && e < Math.max(2, epithet.length / 3)) return { name: k.name, exact: !g && !e };
  }
  return undefined;
}

/**
 * Species a definition spells slightly differently from the record's own specifiers, as
 * [written, specifier]: likely typos in one or the other.
 */
export function misspelledSpecies(text: string, species: string[]): [string, string][] {
  const known = knownSpecies(species);
  const found: [string, string][] = [];
  const plain = text.replace(/_/g, "");
  for (const m of plain.matchAll(NEAR_PATTERN)) {
    const [whole, genus, aside, epithet] = m;
    // Misspelled as printed, and marked so: "Dolomena pulchellus [sic]".
    if (/^\s*\[sic\]/.test(plain.slice(m.index + whole.length))) continue;
    // "Phaëthon (now Phaethon) aethereus": the genus as originally spelled, then as now.
    const now = aside?.match(/\((?:now|originally)\s+(\p{Lu}\p{Ll}+)\)/u)?.[1];
    if (now && nearest(now, epithet!, known)?.exact) continue;
    const match = nearest(genus!, epithet!, known);
    if (match && !match.exact) found.push([`${genus} ${epithet}`, match.name]);
  }
  return found;
}

/**
 * The standard endings of rank-based names above the genus (zoological family group; botanical
 * divisions to subtribes; -iformes for orders of birds and fishes), which personal names don't
 * have: "Felidae", "Cornales", "Cycadophyta", "Passeriformes".
 */
const RANK_ENDINGS =
  /(?:oidea|idae|inae|ini|iformes|aceae|oideae|ineae|ales|phyta|phytina|mycota|mycotina|opsida|mycetes|phyceae)$/;

/**
 * Clade names that definitions cite, as the higher taxa of their specifiers, but that were never
 * submitted to RegNum and lack the standard endings of rank-based names: "(Mollusca)",
 * "(Dicondylia/Zygentoma)". Italicized like the names RegNum has.
 */
export const OTHER_CLADES: readonly string[] = [
  "Acoela",
  "Acoelomorpha",
  "Alethinophidia",
  "Amoebozoa",
  "Anura",
  "Aphroditiformia",
  "Apicomplexa",
  "Aplanulata",
  "Araneoclada",
  "Archaeognatha",
  "Arthropoda",
  "Ascetosporea",
  "Biarmosuchia",
  "Bryozoa",
  "Caenophidia",
  "Calcaronea",
  "Calcarea",
  "Calcinea",
  "Carnosauria",
  "Charadrii",
  "Choanoflagellata",
  "Chondrichthyes",
  "Cirrata",
  "Clitellata",
  "Clupeomorpha",
  "Craniida",
  "Ctenophora",
  "Democlavia",
  "Diadectomorpha",
  "Dicondylia",
  "Dinoflagellata",
  "Elsholtzieae",
  "Embolomeri",
  "Excavata",
  "Filosa",
  "Folivora",
  "Gordiida",
  "Gymnotoidei",
  "Haploscleromorpha",
  "Heterolobosea",
  "Hexapoda",
  "Incirrata",
  "Integripalpia",
  "Jakobida",
  "Keratosa",
  "Lamieae",
  "Lari",
  "Leptosporangiatae",
  "Limnomedusae",
  "Mentheae",
  "Mollusca",
  "Myxospongiae",
  "Mysticeti",
  "Narcomedusae",
  "Neosauropoda",
  "Neotheropoda",
  "Ocimeae",
  "Odonata",
  "Odontoceti",
  "Paleocribellatae",
  "Perolamiina",
  "Phoronida",
  "Phytomyxea",
  "Placozoa",
  "Platyhelminthes",
  "Plenitentoria",
  "Polychaeta",
  "Priapula",
  "Pterygota",
  "Retaria",
  "Rhynchocephalia",
  "Rhynchonellida",
  "Scolecophidia",
  "Scolopaci",
  "Suchia",
  "Temnospondyli",
  "Terebelliformia",
  "Terebratellidina",
  "Terebratulida",
  "Terebratulidina",
  "Thecideida",
  "Vermilingua",
  "Vertebrata",
  "Zygentoma",
];

/**
 * Italicizes a species named in an aside, as its original combination or a synonym, which isn't
 * among the specifiers: "(originally described as Taxus macrophylla Thunberg 1783)", "(originally
 * Pteris aquilina)", "(= Porphyridium purpureum (Bory …)".
 */
export function italicizeAsides(text: string): string {
  return outsideItalics(text, (plain) =>
    plain.replace(
      /(\((?:originally(?: described as)?\s+|=\s*))(\p{Lu}\p{Ll}+\s+\p{Ll}[\p{Ll}-]+)(?![\p{L}_-])/gu,
      "$1_$2_",
    ),
  );
}

/**
 * Italicizes taxon names outside the existing italics: the clade names it is given (those
 * registered), and rank-based names recognized by their endings. A word with such an ending is an
 * author, not a taxon, where a year follows it ("Meneghini 1841", "Griffini, 1913"), or "et al.",
 * initials ("Cappellini, E."), or co-authors and a year ("Gasparini, Chiape and Fernández 1991").
 */
export function italicizeClades(text: string, clades: Set<string>): string {
  return outsideItalics(text, (plain) =>
    plain.replace(
      /(?<![\p{L}_-])\p{Lu}[\p{Ll}]+(?:-\p{Lu}[\p{Ll}]+)*(?![\p{L}_-])/gu,
      (word, offset: number, whole: string) =>
        clades.has(word) ||
        (RANK_ENDINGS.test(word) && !AUTHOR_AFTER.test(whole.slice(offset + word.length)))
          ? `_${word}_`
          : word,
    ),
  );
}

/** What follows an author's surname: see italicizeClades. */
const AUTHOR_AFTER =
  /^(?:,?\s+\d{4}\b|\s+et al\b|,\s+\p{Lu}\.|(?:,\s*\p{Lu}[\p{L}'-]+)*,?\s+(?:and|&)\s+\p{Lu}[\p{L}'-]+,?\s+\d{4}\b)/u;

export interface Backfill {
  /** Species added, with where their authority came from. */
  added: SpeciesSpecifier[];
  /** Species in the abbreviation whose authors and year the definition didn't give. */
  unresolved: string[];
}

/**
 * Restores the species the old database left out: those its `abbreviation` lists but no
 * specifier records, with authors and year from the definition text, the role from the
 * definition's wording (or else the abbreviation), the code of the record's other species, and
 * extant for the internal specifiers of crown-clade definitions (Art. 9.9).
 */
export function backfillSpecifiers(
  definition: string,
  abbreviation: string | null | undefined,
  type: DefinitionType,
  existing: Specifier[],
): Backfill {
  const recorded = new Set(
    existing.flatMap((s) => (s.kind === "species" ? [speciesName(s.name).toLowerCase()] : [])),
  );
  const codes = new Set(existing.flatMap((s) => (s.kind === "species" && s.code ? [s.code] : [])));
  const sharedCode = codes.size === 1 ? [...codes][0] : undefined;
  const crown = CLADE_CATEGORY[type] === "crown";

  const added: SpeciesSpecifier[] = [];
  const unresolved: string[] = [];
  for (const entry of abbreviated(abbreviation ?? "")) {
    const key = speciesName(entry.name).toLowerCase();
    if (recorded.has(key)) continue;
    recorded.add(key);
    // The definition cites the name as the abbreviation does, less any parenthesis.
    const cited = entry.name
      .replace(/\([^)]*\)/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const found = authorityAfter(definition, cited, sharedCode);
    if (!found) {
      unresolved.push(entry.name);
      continue;
    }
    const role = roleIn(definition, cited) ?? entry.role;
    added.push({
      kind: "species",
      name: speciesName(entry.name),
      authors: found.authors,
      year: found.year,
      ...(found.parenthetical || recombined(entry.name, sharedCode) ? { parenthetical: true } : {}),
      ...(sharedCode ? { code: sharedCode } : {}),
      role,
      ...(crown && role === "internal" ? { extant: true } : {}),
      links: [],
    });
  }
  return { added, unresolved };
}

/**
 * A definition of an "extinct clade" ("The largest extinct clade containing …") makes its
 * internal specifiers extinct, whatever the old record says.
 */
function extinctIn(definition: string): (s: Specifier) => Specifier {
  const extinct = /\bextinct clade\b/i.test(definition);
  return (s) =>
    extinct && s.role === "internal" && s.kind !== "apomorphy" ? { ...s, extant: false } : s;
}

/** A species specifier's name in italics: "_Agama agama_", "_Gallus_ (originally _Phasianus_)
 * _gallus_". */
function italicSpecies(s: Specifier): Specifier {
  if (s.kind !== "species" || s.name.includes("_")) return s;
  // A genus alone ("Hynobius") is italic too.
  const name = /^\p{Lu}\p{Ll}+$/u.test(s.name) ? `_${s.name}_` : italicizeSpecies(s.name, [s.name]);
  return { ...s, name };
}

// ── Registrations ──────────────────────────────────────────────────────────────────────────

/** The old statuses (table `status`). An approved name is registered, or published once its
 * protologue is out. */
function statusOf(statusId: string | null | undefined, protologueOut: boolean): RegistrationStatus {
  switch (statusId) {
    case "1":
      return "draft";
    case "2":
      return "submitted";
    case "3":
      return "returned";
    case "4":
      return protologueOut ? "published" : "registered";
    case "5":
      return "rejected";
    default:
      throw new Error(`Unknown status ${statusId}`);
  }
}

/** Who made a change, for records from the old database: its users aren't accounts here yet. */
export const legacyUser = (id: string | null | undefined) =>
  id ? `legacy-user:${id}` : "legacy-user:unknown";

export interface Converted {
  registration: Registration;
  backfill: Backfill;
}

/**
 * One old submission as a registration. Every submission keeps its old id as its registration
 * number: the old site's numbers are its ids, and numbers are never reused, so a submission still
 * awaiting review keeps the number it would have had. The number is permanent once published.
 */
export function toRegistration(row: Row, changes: Row[]): Converted {
  const citations = yaml<LegacyCitations>(row.citations) ?? {};
  const protologue = filled(citations.definitional) ? citations.definitional : undefined;
  const out = !!protologue && !unpublished(citations.definitional);
  const status = statusOf(row.status_id, out);

  const type = DEFINITION_TYPES[text(row.clade_type) ?? ""] ?? "ad-hoc";
  const definitionText = text(row.definition) ?? "";
  const legacySpecifiers = (yaml<LegacySpecifier[]>(row.specifiers) ?? []).filter(Boolean);
  // A total clade's crown clade, by number: "regnum_id=11" or "/submissions/11", in one field
  // or another.
  const crownNumber = legacySpecifiers
    .filter((s) => s.specifier_type === "crown")
    .map((s) => JSON.stringify(s).match(/regnum_id=(\d+)|\/submissions\/(\d+)/))
    .map((m) => m?.[1] ?? m?.[2])
    .find(Boolean);
  const recorded = withoutRepeats(
    legacySpecifiers.filter((s) => s.specifier_type !== "crown").flatMap(specifiers),
  );
  // Read without italics: corrected definitions may already have them. With the qualifying
  // clause, which is part of the definition (Art. 11.12) and may name specifiers.
  const plainDefinition = [definitionText, text(row.qualifying_clause)]
    .filter(Boolean)
    .join(" ")
    .replace(/_/g, "");
  // The old fields never recorded parentheses in authorities; the definition shows them.
  for (const s of recorded) {
    if (s.kind !== "species") continue;
    // Some submitters typed the parentheses into the author's name: "(Wild)".
    const wrapped = s.authors.match(/^\((.+)\)$/);
    if (wrapped) {
      s.authors = wrapped[1]!.trim();
      s.parenthetical = true;
    }
    const found = authorityAfter(plainDefinition, s.name, s.code);
    if (!found || !sameAuthors(found.authors, s.authors)) continue;
    // Authors and year the old record left empty.
    if (!s.authors) s.authors = found.authors;
    if (!s.year) s.year = found.year;
    if (found.parenthetical) s.parenthetical = true;
    if (found.authors.startsWith("(") && !s.authors.startsWith("(")) {
      s.authors = `${found.authors.slice(0, found.authors.indexOf(")") + 1)} ${s.authors}`;
    }
  }
  const backfill = backfillSpecifiers(plainDefinition, row.abbreviation, type, recorded);
  // Every species the definition names: its specifiers, and any the abbreviation lists.
  const species = [
    ...[...recorded, ...backfill.added].flatMap((s) => (s.kind === "species" ? [s.name] : [])),
    ...legacySpecifiers.flatMap((s) => (text(s.specifier_name) ? [text(s.specifier_name)!] : [])),
    ...abbreviated(row.abbreviation ?? "").map((entry) => entry.name),
  ];

  const phylogenies: ReferencePhylogeny[] = [
    citations.primary_phylogeny,
    ...(citations.phylogeny ?? []),
  ]
    .filter(filled)
    // Placeholders for a missing tree ("no tree", "no reference phylogeny"): such names state
    // the apomorphies supporting the clade instead (Art. 9.13).
    .filter((c) => !/^no (tree|reference phylogeny)\b/i.test(text(c.title) ?? ""))
    .map((c) => ({
      kind: "publication" as const,
      publication: publication(c),
      ...(text(c.figure) ? { figure: text(c.figure) } : {}),
    }));

  // Status changes, oldest first; an approval is the registration.
  const history: StatusEvent[] = [];
  for (const change of [...changes].sort((a, b) =>
    (a.changed_at ?? "").localeCompare(b.changed_at ?? ""),
  )) {
    if (!change.changed_at) continue;
    const to = change.status_id === "4" ? status : statusOf(change.status_id, out);
    history.push({
      at: new Date(`${change.changed_at.replace(" ", "T")}Z`).toISOString(),
      ...(history.length ? { from: history.at(-1)!.to } : {}),
      to,
      by: legacyUser(null),
      ...(text(change.comments) ? { comment: text(change.comments) } : {}),
    });
  }
  const approved = changes
    .filter((c) => c.status_id === "4" && c.changed_at)
    .map((c) => c.changed_at!.slice(0, 10))
    .sort()[0];

  const preexisting = citations.preexisting;
  const preexistingCode =
    text(row.preexisting_code) === "None" ? ("none" as const) : code(row.preexisting_code);
  const comments = paragraphs(row.comments);

  return {
    backfill,
    registration: {
      kind: "name",
      id: text(row.guid) ?? "",
      number: { value: Number(row.id), permanent: status === "published" },
      status,
      history,
      name:
        row.preexisting === "1"
          ? {
              type: "converted",
              spelling: text(row.name) ?? "",
              preexisting: {
                spelling: text(row.name) ?? "",
                authors: people(preexisting?.authors),
                publication: filled(preexisting)
                  ? publication(preexisting)
                  : { type: "other", authors: [], title: "" },
                ...(preexistingCode ? { code: preexistingCode } : {}),
              },
            }
          : { type: "new", spelling: text(row.name) ?? "" },
      definition: {
        type,
        text: italicizeNearSpecies(italicizeSpecies(definitionText, species), species),
        ...(text(row.qualifying_clause)
          ? {
              qualifyingClause: italicizeNearSpecies(
                italicizeSpecies(text(row.qualifying_clause)!, species),
                species,
              ),
            }
          : {}),
        // Species names are always italic; the old database stored them as plain text.
        specifiers: [...recorded, ...backfill.added]
          .map(italicSpecies)
          .map(extinctIn(definitionText)),
        ...(crownNumber ? { crownClade: { id: "", number: Number(crownNumber) } } : {}),
        referencePhylogenies: phylogenies,
      },
      // The old database has no contact details for authors, only names.
      definitionalAuthors: people(yaml<LegacyPerson[]>(row.authors)).map((p) => ({
        ...p,
        email: "",
      })),
      ...(protologue ? { publication: publication(protologue) } : {}),
      ...(comments && comments !== "_No comments_" ? { authorComments: comments } : {}),
      annotations: [],
      ...(approved ? { registeredOn: approved } : {}),
      submitterId: legacyUser(row.submitted_by),
    },
  };
}
