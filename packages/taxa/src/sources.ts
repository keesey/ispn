/**
 * Taxonomic databases' name-matching services. Each looks a name up and returns the records it
 * finds with what they say of their authorship and kingdom; match.ts judges which, if any, is the
 * one. They ask through a Fetcher, so a caller can cache answers (tools/migrate keeps them on
 * disk) and pace its requests.
 */
import { fold, type Realm } from "./match.ts";

export interface Query {
  /** The name as databases spell it: "Proteus anguinus", "Testudininae". */
  name: string;
  /** The realm it should be in, if known. */
  realm?: Realm;
}

export interface Candidate {
  /** Its identifier in the namespace. */
  id: string;
  /** Its name, without authorship. */
  name: string;
  authorship?: string;
  /** Where the database puts it, if it says. */
  realm?: Realm;
  /** Its rank, lowercase, if the database says: "species", "genus", "no rank". */
  rank?: string;
  /** The name as first published, where the record is of that (a protonym), not the name. */
  original?: string;
  /** Anything worth showing someone checking the match: rank, status. */
  note?: string;
  /** Whether the record says the taxon is extant (true) or extinct (false), if it says. */
  extant?: boolean;
}

/**
 * GETs (or, with a body, POSTs) JSON, or text, for a source ("gbif"). Null for "not found" and
 * "no content".
 */
export type Fetcher = (
  source: string,
  url: string,
  options?: {
    body?: unknown;
    text?: boolean;
    /** For a request known to be slow: longer than the fetcher's own, up to its maximum. */
    timeoutMs?: number;
  },
) => Promise<unknown>;

export interface Source {
  /** The database's abbreviation and the namespace's name, as in taxonomic_databases. */
  database: string;
  namespace: string;
  lookup(query: Query, fetch: Fetcher): Promise<Candidate[]>;
}

/** Between requests to each service, to stay well within its limits. */
export const PAUSE_MS: Record<string, number> = {
  gbif: 200,
  pbdb: 500,
  col: 300,
  worms: 300,
  ncbi: 400, // three requests a second without an API key
  otol: 300,
  zoobank: 500,
  ipni: 500,
  if: 500,
};

const USER_AGENT = "RegNum taxonomic-database links (https://www.phyloregnum.org/)";

/**
 * Asks services, retrying on rate limits, server errors and lost connections, and keeping
 * PAUSE_MS between requests to each service (from this process). A page waiting on an answer
 * wants fewer attempts and a shorter wait than a script.
 */
export function serviceFetcher({
  attempts = 5,
  timeoutMs = 30_000,
  maxTimeoutMs = 120_000,
} = {}): Fetcher {
  return async (source, url, options = {}) => {
    const wait = Math.min(Math.max(options.timeoutMs ?? 0, timeoutMs), maxTimeoutMs);
    for (let attempt = 1; ; attempt++) {
      await paced(source);
      const response = await fetch(url, {
        method: options.body === undefined ? "GET" : "POST",
        headers: {
          Accept: options.text ? "*/*" : "application/json",
          "User-Agent": USER_AGENT,
          ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: AbortSignal.timeout(wait),
      }).catch((error: unknown) => error as Error);
      if (response instanceof Error || response.status === 429 || response.status >= 500) {
        if (attempt < attempts) {
          await new Promise((resolve) => setTimeout(resolve, 3000 * attempt));
          continue;
        }
        const reason = response instanceof Error ? response.message : response.status;
        throw new Error(`${source} ${url}: ${reason}`);
      }
      if (response.ok && response.status !== 204) {
        return options.text ? await response.text() : await response.json();
      }
      if (response.status === 204 || response.status === 404) return null;
      throw new Error(`${source} ${url}: ${response.status} ${await response.text()}`);
    }
  };
}

/** As a script asks: patiently. */
export const fetchFromService = serviceFetcher();

/** When each service may next be asked. */
const next = new Map<string, number>();

async function paced(source: string) {
  const now = Date.now();
  const at = Math.max(now, next.get(source) ?? 0);
  next.set(source, at + (PAUSE_MS[source] ?? 0));
  if (at > now) await new Promise((resolve) => setTimeout(resolve, at - now));
}

const KINGDOMS: Record<string, Realm> = {
  animalia: "zoological",
  metazoa: "zoological",
  plantae: "botanical",
  fungi: "botanical",
  bacteria: "bacterial",
  archaea: "bacterial",
  viruses: "viral",
};

/** A kingdom's realm. Protists (Chromista, Protozoa, Protista) could be either, so none. */
const realmOfKingdom = (kingdom: string | null | undefined) =>
  kingdom ? KINGDOMS[kingdom.toLowerCase()] : undefined;

const CODES: Record<string, Realm> = {
  zoological: "zoological",
  botanical: "botanical",
  bacterial: "bacterial",
  virus: "viral",
  cultivars: "botanical",
};

const ANIMALIA = { zoological: "Animalia" } as Partial<Record<Realm, string>>;

// ── GBIF ───────────────────────────────────────────────────────────────────────────────────

interface GbifMatch {
  usageKey?: number;
  canonicalName?: string;
  scientificName?: string;
  rank?: string;
  status?: string;
  kingdom?: string;
  matchType?: string;
  alternatives?: GbifMatch[];
}

/** GBIF's backbone taxonomy, by its species matching service (exact matches only). */
export const gbif: Source = {
  database: "GBIF",
  namespace: "Species",
  async lookup({ name, realm }, request) {
    const kingdom = realm && ANIMALIA[realm];
    const match = (await request(
      "gbif",
      `https://api.gbif.org/v1/species/match?verbose=true&strict=true&name=${encodeURIComponent(name)}${
        kingdom ? `&kingdom=${kingdom}` : ""
      }`,
    )) as GbifMatch;
    return [match, ...(match.alternatives ?? [])]
      .filter((m) => m.usageKey && m.matchType === "EXACT" && m.canonicalName)
      .map((m) => ({
        id: String(m.usageKey),
        name: m.canonicalName!,
        authorship: m.scientificName?.slice(m.canonicalName!.length).trim() || undefined,
        realm: realmOfKingdom(m.kingdom),
        rank: m.rank?.toLowerCase(),
        note: [m.rank?.toLowerCase(), m.status?.toLowerCase(), m.kingdom]
          .filter(Boolean)
          .join(", "),
      }));
  },
};

// ── Paleobiology Database ──────────────────────────────────────────────────────────────────

interface PbdbTaxa {
  records?: {
    oid: string;
    nam: string;
    att?: string;
    kgl?: string;
    tdf?: string;
    acn?: string;
    /** "1" extant, "0" extinct. */
    ext?: string;
  }[];
}

/** The Paleobiology Database's taxa, every one with exactly the name. */
export const pbdb: Source = {
  database: "PBDB",
  namespace: "Taxa",
  async lookup({ name }, request) {
    const taxa = (await request(
      "pbdb",
      `https://paleobiodb.org/data1.2/taxa/list.json?show=attr,class&match_name=${encodeURIComponent(name)}`,
    )) as PbdbTaxa | null;
    return (taxa?.records ?? []).map((r) => ({
      id: r.oid.replace(/^txn:/, ""),
      name: r.nam,
      authorship: r.att,
      realm: realmOfKingdom(r.kgl),
      note: [r.kgl, r.tdf && r.acn ? `${r.tdf} ${r.acn}` : r.tdf].filter(Boolean).join(", "),
      extant: r.ext === "1" ? true : r.ext === "0" ? false : undefined,
    }));
  },
};

// ── Catalogue of Life ──────────────────────────────────────────────────────────────────────

interface ColUsage {
  id: string;
  name: string;
  authorship?: string;
  rank?: string;
  code?: string;
  status?: string;
}

interface ColMatch {
  type?: string;
  usage?: ColUsage;
  alternatives?: ColUsage[];
}

/** The latest Catalogue of Life release, by ChecklistBank's matching service. */
export const col: Source = {
  database: "COL",
  namespace: "Taxa",
  async lookup({ name }, request) {
    const match = (await request(
      "col",
      `https://api.checklistbank.org/dataset/3LR/match/nameusage?verbose=true&q=${encodeURIComponent(name)}`,
    )) as ColMatch | null;
    return [...(match?.usage ? [match.usage] : []), ...(match?.alternatives ?? [])].map((u) => ({
      id: u.id,
      name: u.name,
      authorship: u.authorship,
      realm: u.code ? CODES[u.code] : undefined,
      rank: u.rank?.toLowerCase(),
      note: [u.rank, u.status].filter(Boolean).join(", "),
    }));
  },
};

// ── World Register of Marine Species ───────────────────────────────────────────────────────

interface AphiaRecord {
  AphiaID: number;
  scientificname: string;
  authority?: string | null;
  status?: string;
  rank?: string;
  kingdom?: string | null;
  /** 1 extinct, 0 extant, null where WoRMS doesn't say. */
  isExtinct?: number | null;
}

/** WoRMS records with exactly the name, marine or not. */
export const worms: Source = {
  database: "WoRMS",
  namespace: "Taxa",
  async lookup({ name }, request) {
    const records = (await request(
      "worms",
      `https://www.marinespecies.org/rest/AphiaRecordsByName/${encodeURIComponent(name)}?like=false&marine_only=false`,
    )) as AphiaRecord[] | null;
    return (records ?? []).map((r) => ({
      id: String(r.AphiaID),
      name: r.scientificname,
      authorship: r.authority ?? undefined,
      realm: realmOfKingdom(r.kingdom),
      rank: r.rank?.toLowerCase(),
      note: [r.rank?.toLowerCase(), r.status, r.kingdom].filter(Boolean).join(", "),
      extant: r.isExtinct === 0 ? true : r.isExtinct === 1 ? false : undefined,
    }));
  },
};

// ── NCBI Taxonomy ──────────────────────────────────────────────────────────────────────────

interface ESearch {
  esearchresult?: { idlist?: string[] };
}

/** A lineage's realm: Metazoa, Viridiplantae, Fungi and so on. */
function realmOfLineage(lineage: string): Realm | undefined {
  const parts = lineage.split(/;\s*/);
  if (parts.includes("Metazoa")) return "zoological";
  if (parts.includes("Viridiplantae") || parts.includes("Fungi") || parts.includes("Rhodophyta")) {
    return "botanical";
  }
  if (parts[0] === "Bacteria" || parts[0] === "Archaea") return "bacterial";
  if (parts[0] === "Viruses") return "viral";
  return undefined;
}

/** NCBI Taxonomy, by scientific name, with each record's lineage. No authorships. */
export const ncbi: Source = {
  database: "NCBI",
  namespace: "Taxonomy",
  async lookup({ name }, request) {
    const term = encodeURIComponent(`"${name}"[Scientific Name]`);
    const search = (await request(
      "ncbi",
      `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=taxonomy&retmode=json&term=${term}`,
    )) as ESearch;
    const ids = search.esearchresult?.idlist ?? [];
    if (!ids.length) return [];
    const xml = (await request(
      "ncbi",
      `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=taxonomy&retmode=xml&id=${ids.join(",")}`,
      { text: true },
    )) as string;
    // Each record's own <Lineage> comes before its <LineageEx>, whose ancestors aren't wanted.
    const found = new Map<string, Candidate>();
    for (const m of xml.matchAll(
      /<Taxon>\s*<TaxId>(\d+)<\/TaxId>\s*<ScientificName>([^<]*)<\/ScientificName>[\s\S]*?<Rank>([^<]*)<\/Rank>[\s\S]*?<Lineage>([^<]*)<\/Lineage>/g,
    )) {
      const [, id, scientific, rank, lineage] = m;
      if (!ids.includes(id!) || found.has(id!)) continue;
      found.set(id!, {
        id: id!,
        name: scientific!.replace(/&amp;/g, "&"),
        realm: realmOfLineage(lineage!),
        rank: rank!.toLowerCase(),
        note: [rank, lineage!.split(/;\s*/).slice(0, 4).join(" > ")].join(", "),
      });
    }
    return [...found.values()];
  },
};

// ── Open Tree of Life ──────────────────────────────────────────────────────────────────────

interface TnrsResult {
  results?: {
    name: string;
    matches: {
      is_synonym: boolean;
      taxon: { ott_id: number; name: string; unique_name: string; rank: string; flags: string[] };
    }[];
  }[];
}

/** The Open Tree Taxonomy, by its name resolution service, among animals for zoological names. */
export const otol: Source = {
  database: "OTOL",
  namespace: "Taxonomy",
  async lookup({ name, realm }, request) {
    const result = (await request("otol", "https://api.opentreeoflife.org/v3/tnrs/match_names", {
      body: {
        names: [name],
        context_name: realm === "zoological" ? "Animals" : "All life",
        do_approximate_matching: false,
      },
    })) as TnrsResult;
    return (result.results?.[0]?.matches ?? []).map((m) => ({
      id: String(m.taxon.ott_id),
      name: m.taxon.name,
      realm: realm === "zoological" ? realm : undefined,
      rank: m.taxon.rank.toLowerCase() || undefined,
      note: [m.taxon.unique_name, m.taxon.rank, m.is_synonym ? "synonym" : "", ...m.taxon.flags]
        .filter(Boolean)
        .join(", "),
      // It marks extinct taxa, and its own or an ancestor's mark is all it says: no mark doesn't
      // mean extant.
      extant:
        m.taxon.flags.includes("extinct") || m.taxon.flags.includes("extinct_inherited")
          ? false
          : undefined,
    }));
  },
};

// ── ZooBank ────────────────────────────────────────────────────────────────────────────────

interface ZooBankAct {
  tnuuuid: string;
  protonymuuid: string;
  namestring: string;
  rankgroup: string;
  cleanprotonym: string;
  NomenclaturalCode?: string;
}

/**
 * ZooBank's nomenclatural acts: names as first published (protonyms), so a species is found by
 * its epithet, in whatever genus it was published ("Phoca Rosmarus Linnæus, 1758" for Odobenus
 * rosmarus). Zoological names only.
 */
export const zoobank: Source = {
  database: "ZooBank",
  namespace: "Nomenclatural Acts",
  async lookup({ name, realm }, request) {
    if (realm && realm !== "zoological") return [];
    const words = name.split(" ");
    const epithet = words.at(-1)!;
    const named = (acts: ZooBankAct[] | null) =>
      (acts ?? []).filter((a) => a.namestring.toLowerCase() === epithet.toLowerCase());
    // The name itself, which finds a species still in its original genus; or else (as ZooBank
    // finds other names for it too, but not always its protonym) every name with the epithet,
    // which is slow for a short one, as ZooBank matches it within words.
    let acts = named(
      (await request(
        "zoobank",
        `https://zoobank.org/NomenclaturalActs.json/${encodeURIComponent(words.join("_"))}`,
      )) as ZooBankAct[] | null,
    );
    const itself = acts.some((a) => fold(a.cleanprotonym).startsWith(fold(name) + " "));
    if (!itself) {
      acts = named(
        (await request(
          "zoobank",
          `https://zoobank.org/NomenclaturalActs.json?search_term=${encodeURIComponent(epithet)}`,
          { timeoutMs: 120_000 },
        )) as ZooBankAct[] | null,
      );
    }
    const found: Candidate[] = [];
    for (const act of acts) {
      // The protonym's own act, not later usages of it.
      if (act.tnuuuid.toLowerCase() !== act.protonymuuid.toLowerCase()) continue;
      if (act.NomenclaturalCode && act.NomenclaturalCode !== "ICZN") continue;
      // "Phoca Rosmarus Linnæus, 1758": the name runs to its last word, the epithet.
      const at = act.cleanprotonym.toLowerCase().indexOf(act.namestring.toLowerCase());
      if (at < 0) continue;
      const published = act.cleanprotonym.slice(0, at + act.namestring.length).trim();
      // In brackets, ZooBank's guesses ("[Genus?] niloticus [Linnaeus, 1767]").
      const authorship = act.cleanprotonym
        .slice(at + act.namestring.length)
        .replace(/[[\]]/g, "")
        .trim();
      const species = act.rankgroup.toLowerCase() === "species";
      if (species !== words.length > 1) continue;
      if (species && published.split(/\s+/).length !== words.length) continue;
      found.push({
        id: act.protonymuuid.toUpperCase(),
        // As looked up, so that it matches; the protonym is kept apart.
        name,
        original: species ? published.replace(/^\[[^\]]*\]\s*/, "") : undefined,
        authorship: authorship || undefined,
        realm: "zoological",
        rank: act.rankgroup.toLowerCase(),
        note: [act.rankgroup.toLowerCase(), species ? `as ${published}` : ""]
          .filter(Boolean)
          .join(", "),
      });
    }
    return found;
  },
};

// ── IPNI ───────────────────────────────────────────────────────────────────────────────────

interface IpniName {
  recordType?: string;
  id: string;
  name: string;
  authors?: string;
  rank?: string;
  publicationYear?: number;
  family?: string;
  topCopy?: boolean;
  suppressed?: boolean;
  inPowo?: boolean;
}

/** The botanical codes' rank abbreviations, as IPNI and Index Fungorum give them. */
const BOTANICAL_RANKS: Record<string, string> = {
  "spec.": "species",
  "sp.": "species",
  "subsp.": "subspecies",
  "var.": "variety",
  "f.": "form",
  "gen.": "genus",
  "subgen.": "subgenus",
  "sect.": "section",
  "trib.": "tribe",
  "subtrib.": "subtribe",
  "fam.": "family",
  "subfam.": "subfamily",
  "ord.": "order",
  "subord.": "suborder",
  "class.": "class",
  "subclass.": "subclass",
  "phyl.": "phylum",
  "subphyl.": "subphylum",
  "div.": "division",
  "regn.": "kingdom",
  "subregn.": "subkingdom",
};

const botanicalRank = (rank: string | undefined) =>
  rank ? (BOTANICAL_RANKS[rank.toLowerCase()] ?? rank.toLowerCase()) : undefined;

/** Family names the botanical code conserves without "-aceae". */
const FAMILIES = new Set([
  "compositae",
  "cruciferae",
  "gramineae",
  "guttiferae",
  "labiatae",
  "leguminosae",
  "palmae",
  "papilionaceae",
  "umbelliferae",
]);

/**
 * IPNI's filter for the ranks a name's ending implies, or none where IPNI has few names of them
 * (above family): "-aceae" a family, "-oideae", "-eae", "-inae" below it, else a genus.
 */
function ipniFilter(name: string): string | undefined {
  const lower = name.toLowerCase();
  if (name.includes(" ")) return "f_species";
  if (lower.endsWith("aceae") || FAMILIES.has(lower)) return "f_familial";
  if (
    /(ales|ineae|anae|idae|opsida|phyta|phytina|mycota|mycotina|mycetes|mycetidae)$/.test(lower)
  ) {
    return undefined;
  }
  if (/(oideae|eae|inae)$/.test(lower)) return "f_infrafamilial";
  return "f_generic";
}

/**
 * The International Plant Names Index: names of seed plants, ferns and lycophytes as published,
 * each combination its own record, with authors and year. Botanical names only, at or below
 * family.
 */
export const ipni: Source = {
  database: "IPNI",
  namespace: "Names",
  async lookup({ name, realm }, request) {
    if (realm && realm !== "botanical") return [];
    const filter = ipniFilter(name);
    if (!filter) return [];
    const found = (await request(
      "ipni",
      `https://www.ipni.org/api/1/search?perPage=100&f=${filter}&q=${encodeURIComponent(name)}`,
    )) as { results?: IpniName[] } | null;
    const named = (found?.results ?? []).filter(
      (r) =>
        r.recordType === "citation" &&
        r.topCopy !== false &&
        !r.suppressed &&
        r.name.toLowerCase() === name.toLowerCase(),
    );
    // IPNI's records come from three indexes, which may each have the name: of those with the
    // same authors, the one Plants of the World Online uses, where it uses one.
    const authorsOf = (r: IpniName) => fold(r.authors ?? "");
    const used = new Set(named.filter((r) => r.inPowo).map(authorsOf));
    return named
      .filter((r) => r.inPowo || !used.has(authorsOf(r)))
      .map((r) => ({
        id: r.id,
        name: r.name,
        authorship:
          [r.authors, r.publicationYear].filter((p) => p !== undefined && p !== "").join(" ") ||
          undefined,
        realm: "botanical" as const,
        rank: botanicalRank(r.rank),
        note: [botanicalRank(r.rank), r.family].filter(Boolean).join(", "),
      }));
  },
};

// ── Index Fungorum ─────────────────────────────────────────────────────────────────────────

/** A field of an Index Fungorum record, whose XML element names encode spaces as "_x0020_". */
function fungorumField(record: string, field: string): string | undefined {
  const tag = field.replace(/ /g, "_x0020_");
  const value = new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(record)?.[1];
  return value
    ?.replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

/**
 * Index Fungorum: names of fungi as published, each combination its own record, with authors and
 * year, at every rank. Leaves out its deprecated records and orthographic variants. Botanical
 * names only.
 */
export const indexFungorum: Source = {
  database: "IF",
  namespace: "Names",
  async lookup({ name, realm }, request) {
    if (realm && realm !== "botanical") return [];
    const xml = (await request(
      "if",
      `https://www.indexfungorum.org/ixfwebservice/fungus.asmx/NameSearch?SearchText=${encodeURIComponent(name)}&AnywhereInText=false&MaxNumber=100`,
      { text: true },
    )) as string | null;
    const found: Candidate[] = [];
    for (const [, record] of (xml ?? "").matchAll(/<IndexFungorum>([\s\S]*?)<\/IndexFungorum>/g)) {
      const own = fungorumField(record!, "NAME OF FUNGUS");
      const id = fungorumField(record!, "RECORD NUMBER");
      if (!own || !id || own.toLowerCase() !== name.toLowerCase()) continue;
      const flag = fungorumField(record!, "STS FLAG");
      if (flag === "d" || flag === "o") continue;
      const rank = botanicalRank(fungorumField(record!, "INFRASPECIFIC RANK"));
      const status = fungorumField(record!, "NAME STATUS");
      const current = fungorumField(record!, "CURRENT NAME");
      found.push({
        id,
        name: own,
        authorship:
          [fungorumField(record!, "AUTHORS"), fungorumField(record!, "YEAR OF PUBLICATION")]
            .filter(Boolean)
            .join(" ") || undefined,
        realm: "botanical",
        rank,
        note: [rank, status?.toLowerCase(), current && current !== own ? `now ${current}` : ""]
          .filter(Boolean)
          .join(", "),
      });
    }
    return found;
  },
};

export const SOURCES = [gbif, pbdb, col, worms, ncbi, otol, zoobank, ipni, indexFungorum];
