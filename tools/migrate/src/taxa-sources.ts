/**
 * Taxonomic databases' name-matching services, for regnum:taxa (regnum-taxa.ts). Each looks a
 * name up and returns the records it finds with what they say of their authorship and kingdom;
 * regnum-taxa.ts decides which, if any, is the one. Responses are cached in .cache/regnum-taxa,
 * so a rerun asks only about names it hasn't asked about.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Which rank-based code a name falls under, as far as telling homonyms apart goes. */
export type Realm = "zoological" | "botanical" | "bacterial" | "viral";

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
  /** Anything worth showing someone checking the match: rank, status. */
  note?: string;
}

export interface Source {
  /** The database's abbreviation and the namespace's name, as in taxonomic_databases. */
  database: string;
  namespace: string;
  /** Between requests, to stay well within the service's limits. */
  pauseMs: number;
  lookup(query: Query): Promise<Candidate[]>;
}

const USER_AGENT = "RegNum taxonomic-database links (https://www.phyloregnum.org/)";
const CACHE = path.resolve(import.meta.dirname, "../../../.cache/regnum-taxa");

/** Requests each source has sent (not answered from the cache), so callers pause only after those. */
export const sent = new Map<string, number>();

/** GETs (or POSTs) JSON or text, through the cache. Null for "not found" and "no content". */
async function request(
  source: string,
  url: string,
  options: { body?: unknown; text?: boolean } = {},
): Promise<unknown> {
  const key = createHash("sha256")
    .update(url + (options.body === undefined ? "" : JSON.stringify(options.body)))
    .digest("hex");
  const file = path.join(CACHE, source, `${key}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  sent.set(source, (sent.get(source) ?? 0) + 1);
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, {
      method: options.body === undefined ? "GET" : "POST",
      headers: {
        Accept: options.text ? "*/*" : "application/json",
        "User-Agent": USER_AGENT,
        ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(30_000),
    }).catch((error: unknown) => error as Error);
    if (response instanceof Error || response.status === 429 || response.status >= 500) {
      if (attempt < 5) {
        await new Promise((resolve) => setTimeout(resolve, 3000 * attempt));
        continue;
      }
      const reason = response instanceof Error ? response.message : response.status;
      throw new Error(`${source} ${url}: ${reason}`);
    }
    let value: unknown = null;
    if (response.ok && response.status !== 204) {
      value = options.text ? await response.text() : await response.json();
    } else if (!response.ok && response.status !== 404) {
      throw new Error(`${source} ${url}: ${response.status} ${await response.text()}`);
    }
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(value));
    return value;
  }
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
  pauseMs: 200,
  async lookup({ name, realm }) {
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
  pauseMs: 500,
  async lookup({ name }) {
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
  pauseMs: 300,
  async lookup({ name }) {
    const match = (await request(
      "col",
      `https://api.checklistbank.org/dataset/3LR/match/nameusage?verbose=true&q=${encodeURIComponent(name)}`,
    )) as ColMatch | null;
    return [...(match?.usage ? [match.usage] : []), ...(match?.alternatives ?? [])].map((u) => ({
      id: u.id,
      name: u.name,
      authorship: u.authorship,
      realm: u.code ? CODES[u.code] : undefined,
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
  pauseMs: 300,
  async lookup({ name }) {
    const records = (await request(
      "worms",
      `https://www.marinespecies.org/rest/AphiaRecordsByName/${encodeURIComponent(name)}?like=false&marine_only=false`,
    )) as AphiaRecord[] | null;
    return (records ?? []).map((r) => ({
      id: String(r.AphiaID),
      name: r.scientificname,
      authorship: r.authority ?? undefined,
      realm: realmOfKingdom(r.kingdom),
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
  pauseMs: 400, // three requests a second without an API key
  async lookup({ name }) {
    const term = encodeURIComponent(`"${name}"[Scientific Name]`);
    const before = sent.get("ncbi") ?? 0;
    const search = (await request(
      "ncbi",
      `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=taxonomy&retmode=json&term=${term}`,
    )) as ESearch;
    const ids = search.esearchresult?.idlist ?? [];
    if (!ids.length) return [];
    if ((sent.get("ncbi") ?? 0) > before) {
      await new Promise((resolve) => setTimeout(resolve, this.pauseMs));
    }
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
  pauseMs: 300,
  async lookup({ name, realm }) {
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
      note: [m.taxon.unique_name, m.taxon.rank, m.is_synonym ? "synonym" : "", ...m.taxon.flags]
        .filter(Boolean)
        .join(", "),
    }));
  },
};

export const SOURCES = [gbif, pbdb, col, worms, ncbi, otol];
