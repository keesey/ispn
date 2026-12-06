"use client";

import type {
  Author,
  ExternalLink,
  PersonName,
  Publication,
  RankBasedCode,
  ReferencePhylogeny,
  Specifier,
} from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { useId, useState } from "react";
import { Provisions } from "@/components/Provisions";
import { parseCitation } from "./citation";
import { speciesShown, speciesTyped } from "./species";
import { Checkbox, fieldStyles, ListEditor, SelectField, TextField } from "./fields";
import { IssueScope, useIssueProps } from "./issues";

/** Editors for the parts of a registration that recur: people, publications, specifiers. */

export const CODES: readonly (readonly [RankBasedCode, string])[] = [
  ["ICZN", "ICZN (zoological)"],
  ["ICNafp", "ICNafp (algae, fungi and plants)"],
  ["ICNP", "ICNP (prokaryotes)"],
  ["ICVCN", "ICVCN (viruses)"],
  ["ICNCP", "ICNCP (cultivated plants)"],
];

const ITALICS_HINT = "Put taxon names between underscores for italics: _Homo sapiens_.";

// ── People ─────────────────────────────────────────────────────────────────────────────────

const peopleStyles = {
  label: css({ fontWeight: "600", color: "heading", fontSize: "sm", marginBottom: "2" }),
};

/**
 * Names as printed: a publication's authors or editors, a preexisting name's authors. Each in a
 * box with buttons to reorder or remove it, as the Authors section has; surname and
 * given names side by side on wider screens, or (`stacked`) one above the other with the buttons
 * beside them. A row left blank is dropped when the draft is saved.
 */
export function PeopleEditor({
  label,
  noun = "Author",
  people,
  onChange,
  required,
  stacked = false,
  path,
}: {
  label: string;
  /** What each person is, for the add button: "Author", "Editor". */
  noun?: string;
  people: PersonName[];
  onChange: (people: PersonName[]) => void;
  /** At least one name is needed: the first surname is marked required. */
  required?: boolean;
  /** Whether surname and given names are stacked, with the buttons beside them. */
  stacked?: boolean;
  /** Where the validator reports a problem with the whole list: "name.preexisting.authors". */
  path?: string;
}) {
  const shown: PersonName[] = people.length ? people : [{ family: "" }];
  const article = /^[AEIOU]/i.test(noun) ? "an" : "a";
  const issueProps = useIssueProps(path);
  return (
    <fieldset
      className={css({ gridColumn: { md: "span 6" } })}
      aria-describedby={issueProps["aria-describedby"]}
    >
      <legend className={peopleStyles.label}>
        {label}
        {required && <span aria-hidden> *</span>}
      </legend>
      <ListEditor<PersonName>
        items={shown}
        onChange={onChange}
        noun={noun.toLowerCase()}
        addLabel={`Add ${article} ${noun.toLowerCase()}`}
        create={() => ({ family: "" })}
        minimum={1}
        beside={stacked}
        render={(p, change, i) => (
          <div className={fieldStyles.grid}>
            <TextField
              label="Surname"
              required={required && i === 0}
              span={stacked ? 6 : 3}
              value={p.family}
              onChange={(family) => change({ ...p, family })}
            />
            <TextField
              label="Given names or initials"
              optional
              span={stacked ? 6 : 3}
              value={p.given}
              onChange={(given) => change({ ...p, given })}
            />
          </div>
        )}
      />
    </fieldset>
  );
}

/** A registration's author, with the contact details App. A asks for (kept private). */
export function AuthorEditor({
  author: a,
  onChange,
}: {
  author: Author;
  onChange: (author: Author) => void;
}) {
  const set = (change: Partial<Author>) => onChange({ ...a, ...change });
  return (
    <div className={fieldStyles.grid}>
      <TextField
        label="Surname"
        required
        span={3}
        value={a.family}
        onChange={(family) => set({ family })}
      />
      <TextField
        label="Given names"
        optional
        span={2}
        value={a.given}
        onChange={(given) => set({ given })}
      />
      <TextField
        label="Suffix"
        optional
        span={1}
        placeholder="Jr."
        value={a.suffix}
        onChange={(suffix) => set({ suffix })}
      />
      <TextField
        label="Email"
        type="email"
        required
        span={3}
        path="email"
        value={a.email}
        onChange={(email) => set({ email })}
        hint="Private: only RegNum's administrators see it."
      />
      <TextField
        label="ORCID iD"
        optional
        span={3}
        placeholder="0000-0000-0000-0000"
        value={a.orcid}
        onChange={(orcid) => set({ orcid })}
      />
      <TextField
        label="Home page"
        type="url"
        optional
        span={6}
        value={a.homepage}
        onChange={(homepage) => set({ homepage })}
      />
      <details className={css({ gridColumn: { md: "span 6" }, fontSize: "sm" })}>
        <summary className={css({ cursor: "pointer", color: "text.muted" })}>
          More contact details (optional, private)
        </summary>
        <div className={fieldStyles.grid} style={{ marginTop: "0.75rem" }}>
          <TextField
            label="Mailing address"
            multiline
            optional
            value={a.mailingAddress}
            onChange={(mailingAddress) => set({ mailingAddress })}
          />
          <TextField
            label="Phone"
            optional
            span={3}
            value={a.phone}
            onChange={(phone) => set({ phone })}
          />
          <TextField label="Fax" optional span={3} value={a.fax} onChange={(fax) => set({ fax })} />
        </div>
      </details>
    </div>
  );
}

// ── Publications ───────────────────────────────────────────────────────────────────────────

const PUBLICATION_TYPES: readonly (readonly [Publication["type"], string])[] = [
  ["article", "Journal article"],
  ["chapter", "Book chapter"],
  ["book", "Book"],
  ["thesis", "Thesis"],
  ["other", "Other"],
];

export const emptyPublication = (): Publication => ({ type: "article", authors: [], title: "" });

const importStyles = {
  details: css({ gridColumn: { md: "span 6" }, fontSize: "sm" }),
  summary: css({ cursor: "pointer", color: "brand", fontWeight: "600" }),
  body: css({ display: "grid", gap: "2", marginTop: "3" }),
  buttons: css({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2" }),
  // A file input, hidden but focusable, inside a label styled as a button.
  upload: css({
    position: "relative",
    _focusWithin: { outline: "2px solid {colors.brand}", outlineOffset: "1px" },
    "& input": { position: "absolute", opacity: 0, width: "1px", height: "1px" },
  }),
  error: css({ color: "danger" }),
};

const CITATION_FILES = ".bib,.bibtex,.ris,.json,.enw,.nbib,.txt";

/**
 * Fills in a publication from a citation pasted or uploaded in a common format (see
 * parseCitation). It replaces what was filled in, except the plate or figure cited.
 */
function CitationImport({
  publication: p,
  onChange,
}: {
  publication: Publication;
  onChange: (publication: Publication) => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const [busy, setBusy] = useState(false);

  async function fill(citation: string) {
    if (busy) return;
    setBusy(true);
    const result = await parseCitation(citation);
    setBusy(false);
    if (!result.ok) {
      setMessage({ text: result.error, error: true });
      return;
    }
    onChange({ ...result.publication, ...(p.figure ? { figure: p.figure } : {}) });
    setText("");
    setMessage({
      text: `Filled in from ${result.format}${
        result.count > 1 ? ` (the first of ${result.count} citations)` : ""
      }. Check the fields below.`,
    });
  }

  return (
    <details className={importStyles.details}>
      <summary className={importStyles.summary}>Fill in from a citation</summary>
      <div className={importStyles.body}>
        <label htmlFor={id} className={fieldStyles.hint}>
          Paste a citation in BibTeX, RIS, CSL JSON, EndNote (.enw) or NBIB (PubMed) format, or
          upload a file. It replaces what is filled in below.
        </label>
        <textarea
          id={id}
          className={fieldStyles.control}
          rows={4}
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className={importStyles.buttons}>
          <button
            type="button"
            className={fieldStyles.small}
            aria-disabled={busy || !text.trim() || undefined}
            onClick={() => text.trim() && void fill(text)}
          >
            Fill in
          </button>
          <label className={cx(fieldStyles.small, importStyles.upload)}>
            Upload a file
            <input
              type="file"
              accept={CITATION_FILES}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void file.text().then(fill);
              }}
            />
          </label>
          {/* Always present, so screen readers announce what filling in found. */}
          <span role="status" className={cx(message?.error && importStyles.error)}>
            {busy ? "Reading…" : message?.text}
          </span>
        </div>
      </div>
    </details>
  );
}

/** A bibliographic reference, with the elements Art. 9.16 asks for. */
export function PublicationEditor({
  publication: p,
  onChange,
  figure = false,
  stackedPeople = false,
}: {
  publication: Publication;
  onChange: (publication: Publication) => void;
  /** Whether to ask for the plate or figure cited. */
  figure?: boolean;
  /** Whether authors' and editors' names are stacked, with their buttons beside them. */
  stackedPeople?: boolean;
}) {
  const set = (change: Partial<Publication>) => onChange({ ...p, ...change });
  return (
    <div className={fieldStyles.grid}>
      <CitationImport publication={p} onChange={onChange} />
      <SelectField
        label="Type"
        span={2}
        options={PUBLICATION_TYPES}
        value={p.type}
        onChange={(type) => set({ type })}
      />
      <TextField
        label="Date"
        optional
        span={2}
        placeholder="2020 or 2020-04-29"
        path="date"
        value={p.date}
        onChange={(date) => set({ date })}
        hint="Year, or the full publication date."
      />
      <TextField
        label="Disambiguating letter"
        optional
        span={2}
        placeholder="b"
        path="yearSuffix"
        value={p.yearSuffix}
        onChange={(yearSuffix) => set({ yearSuffix })}
        hint='The "b" of "1825b", if any.'
      />
      <PeopleEditor
        label="Authors"
        required
        stacked={stackedPeople}
        people={p.authors}
        onChange={(authors) => set({ authors })}
      />
      <TextField
        label="Title"
        required
        multiline
        value={p.title}
        onChange={(title) => set({ title })}
        hint={ITALICS_HINT}
      />
      {p.type === "article" && (
        <>
          <TextField
            label="Journal"
            optional
            span={3}
            value={p.journal}
            onChange={(journal) => set({ journal })}
          />
          <TextField
            label="Volume"
            optional
            span={1}
            value={p.volume}
            onChange={(volume) => set({ volume })}
          />
          <TextField
            label="Issue"
            optional
            span={1}
            value={p.issue}
            onChange={(issue) => set({ issue })}
          />
          <TextField
            label="Pages"
            optional
            span={1}
            value={p.pages}
            onChange={(pages) => set({ pages })}
          />
          <TextField
            label="ISSN"
            optional
            span={2}
            placeholder="0000-0000"
            value={p.issn}
            onChange={(issn) => set({ issn })}
          />
        </>
      )}
      {p.type === "chapter" && (
        <>
          <TextField
            label="Book title"
            optional
            value={p.bookTitle}
            onChange={(bookTitle) => set({ bookTitle })}
          />
          <PeopleEditor
            label="Editors"
            noun="Editor"
            stacked={stackedPeople}
            people={p.editors ?? []}
            onChange={(editors) => set({ editors: editors.length ? editors : undefined })}
          />
          <TextField
            label="Pages"
            optional
            span={2}
            value={p.pages}
            onChange={(pages) => set({ pages })}
          />
        </>
      )}
      {(p.type === "chapter" || p.type === "book" || p.type === "thesis") && (
        <>
          <TextField
            label={p.type === "thesis" ? "Institution" : "Publisher"}
            optional
            span={2}
            value={p.publisher}
            onChange={(publisher) => set({ publisher })}
          />
          <TextField
            label="Place"
            optional
            span={2}
            value={p.place}
            onChange={(place) => set({ place })}
          />
        </>
      )}
      {p.type === "book" && (
        <TextField
          label="Edition"
          optional
          span={2}
          value={p.edition}
          onChange={(edition) => set({ edition })}
        />
      )}
      {(p.type === "book" || p.type === "chapter") && (
        <>
          <PeopleEditor
            label="Series editors"
            noun="Series editor"
            stacked={stackedPeople}
            people={p.seriesEditors ?? []}
            onChange={(seriesEditors) =>
              set({ seriesEditors: seriesEditors.length ? seriesEditors : undefined })
            }
          />
          <TextField
            label="ISBN"
            optional
            span={2}
            value={p.isbn}
            onChange={(isbn) => set({ isbn })}
          />
        </>
      )}
      <TextField
        label="DOI"
        optional
        span={3}
        placeholder="10.1234/…"
        value={p.doi}
        onChange={(doi) => set({ doi })}
      />
      <TextField
        label="URL"
        type="url"
        optional
        span={3}
        value={p.url}
        onChange={(url) => set({ url })}
      />
      {figure && (
        <TextField
          label="Plate or figure"
          optional
          span={3}
          value={p.figure}
          onChange={(figure) => set({ figure })}
        />
      )}
    </div>
  );
}

// ── Specifiers ─────────────────────────────────────────────────────────────────────────────

const SPECIFIER_KINDS: readonly (readonly [string, string])[] = [
  ["species", "Species"],
  ["type-specimen", "Type specimen"],
  ["specimen", "Other specimen"],
  ["apomorphy", "Apomorphy"],
];

type SpecifierKind = "species" | "type-specimen" | "specimen" | "apomorphy";

function kindOf(s: Specifier): SpecifierKind {
  return s.kind === "specimen" && s.typifies ? "type-specimen" : s.kind;
}

/** A blank specifier of a kind, keeping what all kinds share. */
export function emptySpecifier(
  kind: SpecifierKind,
  role: Specifier["role"] = "internal",
  extant?: boolean,
): Specifier {
  const base = { role, links: [], ...(extant === undefined ? {} : { extant }) };
  switch (kind) {
    case "species":
      return { kind: "species", ...base, name: "", authors: "", year: "" };
    case "type-specimen":
      return { kind: "specimen", ...base, typifies: { name: "", authors: "", year: "" } };
    case "specimen":
      return { kind: "specimen", ...base };
    case "apomorphy":
      return { kind: "apomorphy", ...base, role: "internal", description: "" };
  }
}

export function specifierTitle(s: Specifier): string {
  const role = s.role === "internal" ? "Internal" : "External";
  switch (kindOf(s)) {
    case "species":
      return `${role} species`;
    case "type-specimen":
      return `${role} type specimen`;
    case "specimen":
      return `${role} specimen`;
    case "apomorphy":
      return "Apomorphy";
  }
}

/** A species name with its authority, as a species specifier or a typified name has. */
function SpeciesNameFields({
  value: v,
  onChange,
  label,
}: {
  value: {
    name: string;
    authors: string;
    year: string;
    parenthetical?: boolean;
    code?: RankBasedCode;
  };
  onChange: (value: Partial<typeof v>) => void;
  label: string;
}) {
  return (
    <>
      <TextField
        label={label}
        required
        italic
        span={3}
        placeholder="Homo sapiens"
        value={speciesShown(v.name)}
        onChange={(typed) => onChange({ name: speciesTyped(typed) })}
      />
      <TextField
        label="Author(s)"
        required
        span={2}
        placeholder="Linnaeus"
        value={v.authors}
        onChange={(authors) => onChange({ authors })}
      />
      <TextField
        label="Year"
        required
        span={1}
        placeholder="1758"
        value={v.year}
        onChange={(year) => onChange({ year })}
      />
      <SelectField<RankBasedCode>
        label="Governing code"
        required
        optional
        span={3}
        options={CODES}
        value={v.code}
        onChange={(code) => onChange({ code })}
      />
      <div className={css({ gridColumn: { md: "span 3" }, alignSelf: "end", paddingBottom: "2" })}>
        <Checkbox
          label="Authority in parentheses (not the original combination)"
          checked={!!v.parenthetical}
          onChange={(parenthetical) => onChange({ parenthetical: parenthetical || undefined })}
        />
      </div>
    </>
  );
}

/** A species, specimen or apomorphy specifier (Art. 11), with the fields its kind requires. */
export function SpecifierEditor({
  specifier: s,
  onChange,
  crown,
}: {
  specifier: Specifier;
  onChange: (specifier: Specifier) => void;
  /** Whether the definition is a crown-clade one, which asks whether specifiers are extant. */
  crown: boolean;
}) {
  const kind = kindOf(s);
  return (
    <div className={fieldStyles.grid}>
      <SelectField
        label="Kind"
        span={3}
        options={SPECIFIER_KINDS}
        value={kind}
        onChange={(next) => onChange(emptySpecifier(next as SpecifierKind, s.role, s.extant))}
      />
      {s.kind === "apomorphy" ? (
        <p className={fieldStyles.hint} style={{ gridColumn: "span 3", alignSelf: "end" }}>
          <Provisions text="An apomorphy is always internal (Art. 11.2)." />
        </p>
      ) : (
        <SelectField
          label="Role"
          span={3}
          options={[
            ["internal", "Internal: within the clade"],
            ["external", "External: outside the clade"],
          ]}
          value={s.role}
          onChange={(role) => onChange({ ...s, role })}
        />
      )}
      {crown && s.kind !== "apomorphy" && (
        <Checkbox
          label="Extant"
          checked={s.extant !== false}
          onChange={(extant) => onChange({ ...s, extant })}
        />
      )}

      {s.kind === "species" && (
        <SpeciesNameFields
          label="Species name"
          value={s}
          onChange={(change) => onChange({ ...s, ...change })}
        />
      )}

      {s.kind === "specimen" && s.typifies && (
        <>
          <SpeciesNameFields
            label="Species name it typifies"
            value={s.typifies}
            onChange={(change) => onChange({ ...s, typifies: { ...s.typifies!, ...change } })}
          />
          <TextField
            label="Kind of type"
            optional
            span={3}
            placeholder="Holotype"
            value={s.typifies.typeKind}
            onChange={(typeKind) => onChange({ ...s, typifies: { ...s.typifies!, typeKind } })}
          />
          <TextField
            label="Collection and number"
            optional
            span={3}
            placeholder="USNM 12345"
            value={s.collectionData}
            onChange={(collectionData) => onChange({ ...s, collectionData })}
          />
        </>
      )}

      {s.kind === "specimen" && !s.typifies && (
        <>
          <TextField
            label="Institution or collection"
            required
            optional
            span={3}
            value={s.repository}
            onChange={(repository) => onChange({ ...s, repository })}
          />
          <TextField
            label="Collection number or other data"
            required
            optional
            span={3}
            value={s.collectionData}
            onChange={(collectionData) => onChange({ ...s, collectionData })}
          />
          <TextField
            label="Description"
            multiline
            optional
            value={s.description}
            onChange={(description) => onChange({ ...s, description })}
            hint="A description of the specimen, or a published image of it (Art. 11.9). Uploading an image will come later."
          />
          <TextField
            label="Why a specimen that is not a type"
            multiline
            optional
            value={s.justification}
            onChange={(justification) => onChange({ ...s, justification })}
            hint="Which situation of Art. 11.7 permits it."
          />
        </>
      )}

      {s.kind === "apomorphy" && (
        <>
          <TextField
            label="Short name"
            optional
            span={6}
            placeholder="Feathers"
            value={s.name}
            onChange={(name) => onChange({ ...s, name })}
          />
          <TextField
            label="Description"
            required
            multiline
            value={s.description}
            onChange={(description) => onChange({ ...s, description })}
          />
          <TextField
            label="Aspects that must be present"
            multiline
            optional
            value={s.requiredAspects}
            onChange={(requiredAspects) => onChange({ ...s, requiredAspects })}
            hint="For a complex apomorphy (Rec. 9.7B, Art. 9.8)."
          />
        </>
      )}
    </div>
  );
}

// ── Reference phylogenies ──────────────────────────────────────────────────────────────────

const ACCESSION_SOURCES: readonly (readonly [ExternalLink["source"], string])[] = [
  ["treebase", "TreeBASE"],
  ["otl", "Open Tree of Life"],
  ["other", "Other"],
];

/** A reference phylogeny: where it was published, or where it is deposited (Art. 9.13). */
export function PhylogenyEditor({
  phylogeny: p,
  onChange,
}: {
  phylogeny: ReferencePhylogeny;
  onChange: (phylogeny: ReferencePhylogeny) => void;
}) {
  const set = (change: Partial<ReferencePhylogeny>) => onChange({ ...p, ...change });
  return (
    <div className={fieldStyles.grid}>
      <Checkbox
        label="Published"
        checked={!!p.publication}
        onChange={(published) => set({ publication: published ? emptyPublication() : undefined })}
      />
      {p.publication && (
        <div className={css({ gridColumn: { md: "span 6" } })}>
          <IssueScope path="publication">
            <PublicationEditor
              publication={p.publication}
              onChange={(publication) => set({ publication })}
            />
          </IssueScope>
        </div>
      )}
      <TextField
        label="Figure or tree"
        optional
        span={2}
        placeholder="Fig. 2"
        value={p.figure}
        onChange={(figure) => set({ figure })}
      />
      <TextField
        label="URL"
        type="url"
        optional
        span={4}
        value={p.url}
        onChange={(url) => set({ url })}
      />
      <SelectField<ExternalLink["source"]>
        label="Deposited in"
        optional
        span={2}
        options={ACCESSION_SOURCES}
        value={p.accession?.source}
        onChange={(source) => set({ accession: source ? { ...p.accession, source } : undefined })}
      />
      {p.accession && (
        <TextField
          label="Accession number"
          optional
          span={4}
          value={p.accession.id}
          onChange={(id) => set({ accession: { ...p.accession!, id } })}
        />
      )}
      <TextField
        label="Specifiers not on the tree"
        multiline
        optional
        value={p.specifierNote}
        onChange={(specifierNote) => set({ specifierNote })}
        hint="If some specifiers are not on the tree, how they relate to taxa that are (Art. 11.11)."
      />
    </div>
  );
}
