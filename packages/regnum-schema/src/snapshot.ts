/**
 * The interim RegNum snapshot: published records as the current site (phyloregnum.org) shows
 * them to the public, saved by tools/migrate (regnum:fetch, regnum:parse) into
 * apps/phyloregnum/data/snapshot.json. The record pages are built from it until FLMNH supplies
 * a database export and the schema designed from Article 8 and Appendix A replaces it.
 *
 * Text fields are inline Markdown: _underscores_ for italics (taxon names).
 */

export interface SnapshotFile {
  /** Where the records were read from. */
  source: string;
  records: SnapshotRecord[];
}

export interface SnapshotRecord {
  /** The registration number (Art. 8.1). */
  number: number;
  uuid?: string;
  /** The clade name, e.g. "Acrodonta". */
  name: string;
  /**
   * The name with its authors and status, as the old site shows it: "_Acrodonta_ W. Martin
   * 1838 [J. A. Schulte, II, K. de Queiroz & O. Torres-Carvajal], converted clade name."
   */
  nameString: string;
  /** From the end of the name string. */
  status?: "new" | "converted";
  /** The authors of the name as established under the PhyloCode. */
  authors?: SnapshotPerson[];
  /** Where the name was established (the protologue). */
  citation?: SnapshotCitation;
  /** For a converted name: the preexisting name's governing code, authors and publication. */
  preexisting?: {
    code?: string;
    authors?: SnapshotPerson[];
    citation?: SnapshotCitation;
  };
  /** Administrators' and authors' notes, e.g. a correction to the nominal author; null if none. */
  comments?: string | null;
  /** As the old site names it, e.g. "Minimum Crown Clade", "Apomorphy Based - Standard". */
  definitionType?: string;
  /** The old site shows only one specifier per record, so this list is often incomplete. */
  specifiers?: SnapshotSpecifier[];
  /** The verbatim definition. The old site lost its italics. */
  definition?: string;
  qualifyingClause?: string;
  primaryPhylogeny?: SnapshotPhylogeny;
  additionalPhylogenies?: SnapshotPhylogeny[];
  /** Labelled values the parser didn't recognize, kept as shown. */
  extra?: Record<string, unknown>;
  extraDefinition?: Record<string, unknown>;
}

export interface SnapshotPerson {
  family: string;
  /** Usually initials: "J. A." */
  given?: string;
}

export interface SnapshotCitation {
  /** The citation as the old site formats it. */
  summary: string;
  /** "Book", "Book section", "Journal", … */
  type?: string;
  /** The book's or article's title. */
  title?: string;
  /** For a book section: the chapter's title. */
  sectionTitle?: string;
  authors?: SnapshotPerson[];
  editors?: SnapshotPerson[];
  journal?: string;
  publisher?: string;
  city?: string;
  year?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  edition?: string;
  seriesEditors?: SnapshotPerson[];
  doi?: string;
  url?: string;
  extra?: Record<string, unknown>;
}

export interface SnapshotSpecifier {
  /** "species", "apomorphy", "specimen", … */
  type?: string;
  /** "internal extant", "external", … */
  kind?: string;
  /** For a species: its name, e.g. "_Agama agama_". */
  name?: string;
  authors?: SnapshotPerson[];
  year?: string;
  /** The species name's governing code: "ICZN", "ICBN", … */
  code?: string;
  collectors?: string;
  /** For an apomorphy. */
  characterName?: string;
  characterDescription?: string;
  /** For a total clade: the crown clade it is based on, itself a registered name. */
  crown?: { name: string; number?: number };
  /** Records in outside databases the specifier was matched to. */
  links?: SnapshotLink[];
  extra?: Record<string, unknown>;
}

export interface SnapshotLink {
  /** "NCBI", "uBio" (defunct), or "Web" for a plain URL. */
  source: string;
  id?: string;
  url?: string;
}

export interface SnapshotPhylogeny {
  /** The publication's title. */
  title: string;
  /** The full reference, as the old site formats it. */
  citation: string;
  figure?: string;
  doi?: string;
}
