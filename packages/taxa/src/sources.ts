/**
 * Taxonomic databases' name-matching services. Each looks a name up and returns the records it
 * finds with what they say of their authorship and kingdom; match.ts judges which, if any, is the
 * one. They ask through a Fetcher, so a caller can cache answers (tools/migrate keeps them on
 * disk) and pace its requests.
 */
import type { Realm } from "./match.ts";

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
  /** Anything worth showing someone checking the match: rank, status. */
  note?: string;
}

/**
 * GETs (or, with a body, POSTs) JSON, or text, for a source ("gbif"). Null for "not found" and
 * "no content".
 */
export type Fetcher = (
  source: string,
  url: string,
  options?: { body?: unknown; text?: boolean },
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
};

const USER_AGENT = "RegNum taxonomic-database links (https://www.phyloregnum.org/)";

/**
 * Asks services, retrying on rate limits, server errors and lost connections, and keeping
 * PAUSE_MS between requests to each service (from this process). A page waiting on an answer
 * wants fewer attempts and a shorter wait than a script.
 */
export function serviceFetcher({ attempts = 5, timeoutMs = 30_000 } = {}): Fetcher {
  return async (source, url, options = {}) => {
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
        signal: AbortSignal.timeout(timeoutMs),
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
  records?: { oid: string; nam: string; att?: string; kgl?: string; tdf?: string; acn?: string }[];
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
    }));
  },
};

export const SOURCES = [gbif, pbdb, col, worms, ncbi, otol];
