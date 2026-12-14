"use client";

import {
  checkCrownClade,
  CLADE_CATEGORY,
  validateRegistration,
  type CladeName,
  type Definition,
  type DefinitionType,
  type Issue,
  type NameRegistration,
  type PersonName,
  type RankBasedCode,
} from "@ispn/regnum-schema";
import { css, cx } from "@ispn/ui/css";
import { button, note } from "@ispn/ui/recipes";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { Inline } from "@/components/Inline";
import { Provisions, withProvisions } from "@/components/Provisions";
import { crownCladeName, saveDraftAction, submitAction, type SaveResult } from "../actions";
import { abbreviate } from "@/lib/abbreviate";
import {
  AuthorEditor,
  CODES,
  emptyPublication,
  emptySpecifier,
  PeopleEditor,
  PhylogenyEditor,
  PublicationEditor,
  SpecifierEditor,
  specifierTitle,
} from "./editors";
import {
  Checkbox,
  fieldStyles,
  ListEditor,
  preventEnterSubmit,
  RadioField,
  SelectField,
  TextField,
} from "./fields";
import { IssueProvider, IssueScope } from "./issues";
import { TaxonomicRecordsEditor } from "./taxonomic";
import type { TaxonQuery } from "../taxa";
import { cladeQueryName } from "@ispn/taxa";

/**
 * The submission form: a name registration (new or converted name), edited in the browser and
 * checked against the Code as it changes (validateRegistration), saved as a draft, and submitted
 * for review once nothing required is missing.
 */

/** Definition types (Arts. 9.5–9.10), with the form of each. */
const DEFINITION_TYPES: readonly (readonly [DefinitionType, string, string])[] = [
  ["minimum-clade", "Minimum-clade", "The smallest clade containing A and B (Art. 9.5)."],
  ["maximum-clade", "Maximum-clade", "The largest clade containing A but not Z (Art. 9.6)."],
  [
    "apomorphy-based",
    "Apomorphy-based",
    "The clade characterized by apomorphy M as inherited by A (Art. 9.7).",
  ],
  [
    "minimum-crown-clade",
    "Minimum-crown-clade",
    "The smallest crown clade containing extant A and B (Art. 9.9).",
  ],
  [
    "maximum-crown-clade",
    "Maximum-crown-clade",
    "The largest crown clade containing extant A but not extant Z (Art. 9.9).",
  ],
  [
    "apomorphy-modified-crown-clade",
    "Apomorphy-modified crown-clade",
    "The crown clade characterized by apomorphy M as inherited by extant A (Art. 9.9).",
  ],
  [
    "maximum-total-clade",
    "Maximum-total-clade",
    "The largest clade containing crown clade A but not extant Z (Art. 9.10).",
  ],
  [
    "crown-based-total-clade",
    "Crown-based total-clade",
    "The total clade of a registered crown clade (Arts. 9.10, 10.5).",
  ],
  ["ad-hoc", "Other", "Another kind of definition (Art. 9.4): describe it."],
];

const PREEXISTING_CODES: readonly (readonly [RankBasedCode | "none", string])[] = [
  ...CODES,
  ["none", "None"],
];

/** Whether two lists of names are the same, ignoring spaces around them. */
function samePeople(a: PersonName[], b: PersonName[]): boolean {
  const key = (people: PersonName[]) =>
    JSON.stringify(people.map((p) => [p.family.trim(), p.given?.trim() ?? ""]));
  return key(a) === key(b);
}

/** The sections of the form, each with the issues it shows: those whose paths start so. */
const SECTIONS = [
  { id: "name", title: "Name", paths: ["name"] },
  { id: "authors", title: "Authors", paths: ["definitionalAuthors"] },
  {
    id: "definition",
    title: "Definition",
    paths: [
      "definition.type",
      "definition.typeDescription",
      "definition.text",
      "definition.qualifyingClause",
      "definition.crownClade",
    ],
  },
  { id: "specifiers", title: "Specifiers", paths: ["definition.specifiers"] },
  {
    id: "phylogeny",
    title: "Reference phylogeny",
    paths: ["definition.referencePhylogenies"],
  },
  { id: "publication", title: "Publication", paths: ["publication"] },
  { id: "comments", title: "Comments", paths: [] },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

/** An issue with the id of its entry in its section's list, which its field points to. */
type ListedIssue = Issue & { id: string };

/** A panclade name's definition (Art. 10.5), with the crown clade's name in italics. */
const panDefinition = (crown: string) => `The total clade of the crown clade _${crown}_`;
/** Text that panDefinition wrote, for any crown clade: replaced when the crown clade changes. */
const PAN_DEFINITION = /^the total clade of the crown clade _?[A-Za-z-]+_?\.?$/i;

function sectionOf(issue: Issue): SectionId | undefined {
  return SECTIONS.find((s) => s.paths.some((p: string) => issue.path.startsWith(p)))?.id;
}

const styles = {
  layout: css({
    display: "grid",
    gridTemplateColumns: { base: "1fr", lg: "minmax(0, 2fr) minmax(0, 1fr)" },
    gap: { base: "10", lg: "12" },
    marginTop: "8",
    alignItems: "start",
  }),
  section: css({
    "& + &": { marginTop: "10", paddingTop: "8", borderTop: "1px solid {colors.border}" },
    "& > h2": { marginBottom: "2", color: "heading", fontFamily: "serif", fontSize: "xl" },
    "& > p": { marginBottom: "4", color: "text.muted", fontSize: "sm", maxWidth: "measure" },
  }),
  issues: css({
    marginBottom: "4",
    padding: "3",
    borderRadius: "control",
    background: "warning.surface",
    color: "warning",
    fontSize: "sm",
    listStyle: "none",
    "& li + li": { marginTop: "1" },
  }),
  panel: css({
    position: { lg: "sticky" },
    top: "6",
    display: "grid",
    gap: "4",
    padding: "5",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    fontSize: "sm",
    "& h2": { color: "heading", fontFamily: "serif", fontSize: "lg" },
  }),
  contents: css({
    margin: "0",
    padding: "0",
    listStyle: "none",
    "& li": { display: "flex", justifyContent: "space-between", gap: "2" },
    "& li + li": { marginTop: "1" },
  }),
  count: css({ color: "warning", fontWeight: "600" }),
  done: css({ color: "text.muted" }),
  buttons: css({ display: "flex", flexWrap: "wrap", gap: "2" }),
  muted: css({ color: "text.muted" }),
  block: css({ gridColumn: { md: "span 6" } }),
  abbreviated: css({
    display: "block",
    paddingInline: "3",
    paddingBlock: "2",
    borderRadius: "control",
    background: "surface.tint",
    fontFamily: "serif",
    fontSize: "body",
  }),
};

function Section({
  id,
  title,
  intro,
  issues,
  children,
}: {
  id: SectionId;
  title: string;
  intro?: ReactNode;
  issues: ListedIssue[];
  children: ReactNode;
}) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      {intro && <p>{withProvisions(intro)}</p>}
      {issues.length > 0 && (
        <ul className={styles.issues}>
          {issues.map((issue) => (
            <li key={issue.id} id={issue.id}>
              {issue.severity === "warning" ? "Check: " : ""}
              <Provisions text={issue.message} />{" "}
              {issue.provision !== "Schema" && (
                <span>
                  (<Provisions text={issue.provision} />)
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {children}
    </section>
  );
}

/**
 * What "Find" looks a converted clade name up by: its preexisting name, with that name's code,
 * authors and year. None for a spelling databases wouldn't have.
 */
function cladeQuery(name: Extract<CladeName, { type: "converted" }>): TaxonQuery | undefined {
  const p = name.preexisting;
  const spelling = cladeQueryName(p.spelling.trim());
  if (!spelling) return undefined;
  const authors = p.authors.map((a) => a.family.trim()).filter(Boolean);
  return {
    name: spelling,
    code: p.code && p.code !== "none" ? p.code : undefined,
    authors: authors.length ? authors.join(" & ") : undefined,
    year: p.publication.date?.slice(0, 4),
  };
}

export function SubmissionForm({ initial }: { initial: NameRegistration }) {
  const router = useRouter();
  const [r, setR] = useState(initial);
  // Problems are shown once the submitter has saved, so a blank form isn't all warnings.
  const [checked, setChecked] = useState(!!initial.id);
  // The clade name's own problems are shown as soon as the submitter leaves the field.
  const [spellingChecked, setSpellingChecked] = useState(false);
  // Whether the preexisting name's authors differ from its publication's; otherwise they are
  // kept the same as the publication's.
  const [ownAuthors, setOwnAuthors] = useState(
    initial.name.type === "converted" &&
      !samePeople(initial.name.preexisting.authors, initial.name.preexisting.publication.authors),
  );
  const [result, setResult] = useState<SaveResult>();
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();

  // The crown clade's name, for a crown-based total-clade definition: looked up by its number,
  // for the abbreviated form, a Pan- name's definition, and to check the Pan- name is formed from
  // it. `crownClade` is the lookup for the number entered, once it is done; its `name` is
  // undefined if no registered name has that number.
  const crownNumber = r.definition.crownClade?.number;
  const [crownLookup, setCrownLookup] = useState<{ number: number; name?: string }>();
  useEffect(() => {
    if (!crownNumber) return;
    let current = true;
    void crownCladeName(crownNumber).then((name) => {
      if (current) setCrownLookup({ number: crownNumber, name });
    });
    return () => {
      current = false;
    };
  }, [crownNumber]);
  const crownClade =
    r.definition.type === "crown-based-total-clade" && crownLookup?.number === crownNumber
      ? crownLookup
      : undefined;

  // A panclade name designates a total clade, defined by reference to its crown (Arts. 10.3, 10.5).
  // Its definition is "the total clade of the crown clade X" (Art. 10.5): filled in once the crown
  // clade is known, unless the submitter has written something else.
  const crownName = crownClade?.name;
  const pan = r.name.spelling.startsWith("Pan-");
  const latest = useRef(r);
  useEffect(() => {
    latest.current = r;
  });
  useEffect(() => {
    const { definition } = latest.current;
    const text = definition.text.trim();
    if (!pan || !crownName || (text && !PAN_DEFINITION.test(text))) return;
    if (text === panDefinition(crownName)) return;
    setR((current) => ({
      ...current,
      definition: { ...current.definition, text: panDefinition(crownName) },
    }));
    setDirty(true);
  }, [crownName, pan]);

  const issues = useMemo<ListedIssue[]>(
    () =>
      [...validateRegistration(r), ...checkCrownClade(r, crownClade)].map((issue, i) => ({
        id: `issue-${i}`,
        ...// The name's authors are the publication's unless the submitter says otherwise, so
        // what's missing is the publication's.
        (!ownAuthors && issue.path === "name.preexisting.authors"
          ? {
              ...issue,
              message:
                "Required: the authors of the publication where the name was first published, who are taken to be the name's authors.",
            }
          : issue),
      })),
    [r, ownAuthors, crownClade],
  );
  const errors = issues.filter((i) => i.severity === "error");
  const shown = checked
    ? issues
    : spellingChecked
      ? issues.filter((i) => i.path === "name.spelling")
      : [];
  const issuesIn = (id: SectionId) => shown.filter((i) => sectionOf(i) === id);

  const update = (change: Partial<NameRegistration>) => {
    setR((current) => ({ ...current, ...change }));
    setDirty(true);
  };
  const setName = (name: CladeName) => update({ name });
  const setDefinition = (change: Partial<Definition>) =>
    update({ definition: { ...r.definition, ...change } });

  // Generated from the type and specifiers, except for an ad hoc definition, which its authors
  // write (Note 9.4.1, Rec. 9.4A).
  const adHoc = r.definition.type === "ad-hoc";
  const abbreviated = adHoc ? r.definition.abbreviated : abbreviate(r.definition, crownName);
  // Shown once it can be generated (every specifier it needs is filled in), or for "Other".
  const abbreviatedField = adHoc ? (
    <TextField
      label="Abbreviated form"
      optional
      value={r.definition.abbreviated}
      onChange={(value) => setDefinition({ abbreviated: value })}
      hint="In the notation of Note 9.4.1 (Rec. 9.4A)."
    />
  ) : abbreviated ? (
    <div className={cx(fieldStyles.field, styles.block)}>
      <span>Abbreviated form</span>
      <output className={styles.abbreviated}>
        <Inline text={abbreviated} />
      </output>
      <span className={fieldStyles.hint}>
        <Provisions text="Generated from the definition type and specifiers (Note 9.4.1, Rec. 9.4A)." />
      </span>
    </div>
  ) : null;

  const content = () => ({
    id: r.id,
    name: r.name,
    definition: {
      ...r.definition,
      abbreviated,
      // The statement is hidden once a phylogeny is cited, so it isn't saved either.
      apomorphyStatement: r.definition.referencePhylogenies.length
        ? undefined
        : r.definition.apomorphyStatement,
    },
    definitionalAuthors: r.definitionalAuthors,
    publication: r.publication,
    authorComments: r.authorComments,
  });

  function save(submit: boolean) {
    // The buttons are aria-disabled rather than disabled, so they keep focus; they still do nothing.
    if (pending || (submit && errors.length > 0)) return;
    setChecked(true);
    startTransition(async () => {
      const saved = await (submit ? submitAction : saveDraftAction)(content());
      setResult(saved);
      if (!saved.ok) return;
      setDirty(false);
      if (submit) {
        router.push(`/submit?submitted=${saved.id}`);
      } else if (!r.id) {
        setR((current) => ({ ...current, id: saved.id }));
        router.replace(`/submit/${saved.id}`);
      }
    });
  }

  const crown = CLADE_CATEGORY[r.definition.type] === "crown";

  // What saving found: what is still needed, by section, or that it can be submitted.
  const neededIn = SECTIONS.filter((s) => errors.some((i) => sectionOf(i) === s.id)).map(
    (s) => s.title,
  );
  const savedMessage = errors.length
    ? `Saved. ${errors.length} ${errors.length === 1 ? "thing is" : "things are"} needed before it can be submitted${neededIn.length ? `, in ${neededIn.join(", ")}` : ""}.`
    : "Saved. It can be submitted for review.";
  const definitionHint = DEFINITION_TYPES.find(([type]) => type === r.definition.type)?.[2];
  const name = r.name;

  return (
    // The browser's own validation would block saving an incomplete draft; the Code's
    // requirements are checked here instead (validateRegistration), and only block submitting.
    <form
      className={styles.layout}
      noValidate
      onKeyDown={preventEnterSubmit}
      onSubmit={(e) => {
        e.preventDefault();
        save(false);
      }}
    >
      <IssueProvider issues={shown}>
        <div>
          <Section id="name" title="Name" issues={issuesIn("name")}>
            <div className={fieldStyles.grid}>
              <TextField
                label="Clade name"
                required
                autoComplete="off"
                italic
                span={3}
                path="name.spelling"
                value={name.spelling}
                onChange={(spelling) =>
                  update({
                    name: { ...name, spelling },
                    ...(spelling.startsWith("Pan-") &&
                    r.definition.type !== "crown-based-total-clade"
                      ? { definition: { ...r.definition, type: "crown-based-total-clade" } }
                      : {}),
                  })
                }
                onBlur={() => setSpellingChecked(true)}
                hint="One word with an initial capital (Art. 17.1)."
              />
              <RadioField
                label="Type"
                options={[
                  ["new", "New clade name", "not previously published"],
                  ["converted", "Converted clade name", "a preexisting name (Art. 9.2)"],
                ]}
                value={name.type === "converted" ? "converted" : "new"}
                onChange={(type) => {
                  setOwnAuthors(false);
                  // A name being registered new isn't in taxonomic databases yet (it may be once
                  // it's published), so it drops any records; converting keeps them.
                  const kept = name.taxonomicRecords
                    ? { taxonomicRecords: name.taxonomicRecords }
                    : {};
                  setName(
                    type === "converted"
                      ? {
                          type: "converted",
                          spelling: name.spelling,
                          ...kept,
                          preexisting: {
                            spelling: name.spelling,
                            authors: [],
                            publication: emptyPublication(),
                          },
                        }
                      : { type: "new", spelling: name.spelling },
                  );
                }}
              />
            </div>
            {result?.ok && result.sameSpelling.length > 0 && (
              <aside className={note()} style={{ marginTop: "1rem" }} role="status">
                Other registrations of this spelling:{" "}
                {result.sameSpelling
                  .map((s) => (s.number ? `${s.spelling} (${s.number}, ${s.status})` : s.status))
                  .join("; ")}
                <Provisions text=". A name may not be a homonym of an established one (Art. 13.4). If it is the same clade, check that it isn’t already registered." />
              </aside>
            )}
            {name.type === "converted" && (
              <div style={{ marginTop: "1.5rem" }}>
                <h3 className={css({ fontWeight: "600", color: "heading", marginBottom: "3" })}>
                  Preexisting name
                </h3>
                <div className={fieldStyles.grid}>
                  <TextField
                    label="Spelling"
                    required
                    span={3}
                    value={name.preexisting.spelling}
                    onChange={(spelling) =>
                      setName({ ...name, preexisting: { ...name.preexisting, spelling } })
                    }
                    hint="Usually the same as the converted name."
                  />
                  <SelectField<RankBasedCode | "none">
                    label="Governing code"
                    required
                    optional
                    span={3}
                    options={PREEXISTING_CODES}
                    path="name.preexisting.code"
                    value={name.preexisting.code}
                    onChange={(code) =>
                      setName({ ...name, preexisting: { ...name.preexisting, code } })
                    }
                  />
                  <div className={styles.block}>
                    <h4 className={css({ fontWeight: "600", fontSize: "sm", marginBlock: "2" })}>
                      Where it was first published
                    </h4>
                    <IssueScope path="name.preexisting.publication">
                      <PublicationEditor
                        publication={name.preexisting.publication}
                        stackedPeople
                        onChange={(publication) =>
                          setName({
                            ...name,
                            preexisting: {
                              ...name.preexisting,
                              publication,
                              // Unless the name has its own authors, they are the publication's.
                              ...(ownAuthors ? {} : { authors: publication.authors }),
                            },
                          })
                        }
                      />
                    </IssueScope>
                  </div>
                  <Checkbox
                    label="Check this if the authors of the preexisting name are different from the authors of the publication."
                    checked={ownAuthors}
                    onChange={(checked) => {
                      setOwnAuthors(checked);
                      // Either way, start from the publication's authors: to adjust them
                      // ("Cuvier in Cuvier & Valenciennes"), or to use them as they are.
                      setName({
                        ...name,
                        preexisting: {
                          ...name.preexisting,
                          authors: name.preexisting.publication.authors,
                        },
                      });
                    }}
                  />
                  {ownAuthors && (
                    <PeopleEditor
                      label="Author(s) of the preexisting name"
                      required
                      stacked
                      path="name.preexisting.authors"
                      people={name.preexisting.authors}
                      onChange={(authors) =>
                        setName({ ...name, preexisting: { ...name.preexisting, authors } })
                      }
                    />
                  )}
                  <Checkbox
                    label="Check this if the name is cited with a parenthetical author, as a botanical name at a new rank is: “Macrocarpium (Spach) Nakai”."
                    checked={!!name.preexisting.parenthetical}
                    onChange={(checked) =>
                      setName({
                        ...name,
                        preexisting: {
                          ...name.preexisting,
                          parenthetical: checked ? { authors: [] } : undefined,
                        },
                      })
                    }
                  />
                  {name.preexisting.parenthetical && (
                    <>
                      <PeopleEditor
                        label="Parenthetical author(s)"
                        required
                        stacked
                        path="name.preexisting.parenthetical"
                        people={name.preexisting.parenthetical.authors}
                        onChange={(authors) =>
                          setName({
                            ...name,
                            preexisting: {
                              ...name.preexisting,
                              parenthetical: { ...name.preexisting.parenthetical, authors },
                            },
                          })
                        }
                      />
                      <TextField
                        label="Year"
                        optional
                        span={2}
                        value={name.preexisting.parenthetical.year}
                        onChange={(year) =>
                          setName({
                            ...name,
                            preexisting: {
                              ...name.preexisting,
                              parenthetical: {
                                authors: [],
                                ...name.preexisting.parenthetical,
                                year,
                              },
                            },
                          })
                        }
                        hint="If the citation gives one: “(Endlicher 1839) Reichenbach 1841”."
                      />
                    </>
                  )}
                </div>
              </div>
            )}
            {name.type === "converted" && (
              <div className={cx(fieldStyles.grid, css({ marginTop: "6" }))}>
                <IssueScope path="name">
                  <TaxonomicRecordsEditor
                    what="preexisting name"
                    query={cladeQuery(name)}
                    records={name.taxonomicRecords}
                    onChange={(taxonomicRecords) => setName({ ...name, taxonomicRecords })}
                  />
                </IssueScope>
              </div>
            )}
          </Section>

          <Section
            id="authors"
            title="Authors"
            issues={issuesIn("authors")}
            intro="The authors of the definition, in order. For a new name they are also its authors (Art. 19.1). Contact details are private."
          >
            <ListEditor
              items={r.definitionalAuthors}
              onChange={(definitionalAuthors) => update({ definitionalAuthors })}
              noun="author"
              path="definitionalAuthors"
              addLabel="Add an author"
              create={() => ({ family: "", email: "" })}
              minimum={1}
              render={(a, change) => <AuthorEditor author={a} onChange={change} />}
            />
          </Section>

          <Section id="definition" title="Definition" issues={issuesIn("definition")}>
            <div className={fieldStyles.grid}>
              <SelectField
                label="Definition type"
                path="definition.type"
                options={DEFINITION_TYPES.map(([type, label]) => [type, label] as const)}
                value={r.definition.type}
                disabled={(type) => pan && type !== "crown-based-total-clade"}
                onChange={(type) =>
                  setDefinition({
                    type,
                    ...(type === "crown-based-total-clade" ? {} : { crownClade: undefined }),
                  })
                }
                hint={
                  pan ? (
                    <>
                      <Provisions text={`${definitionHint} A `} />
                      <i>Pan-</i>
                      <Provisions text=" name always has this kind of definition (Arts. 10.3, 10.5)." />
                    </>
                  ) : (
                    definitionHint
                  )
                }
              />
              {r.definition.type === "ad-hoc" && (
                <TextField
                  label="Kind of definition"
                  required
                  optional
                  path="definition.typeDescription"
                  value={r.definition.typeDescription}
                  onChange={(typeDescription) => setDefinition({ typeDescription })}
                />
              )}
              {r.definition.type === "crown-based-total-clade" && (
                <TextField
                  label="Registration number of the crown clade's name"
                  required
                  optional
                  path="definition.crownClade"
                  span={3}
                  value={r.definition.crownClade?.number?.toString()}
                  onChange={(value) => {
                    const number = Number(value);
                    setDefinition({
                      crownClade:
                        value && Number.isInteger(number) && number > 0
                          ? { id: "", number }
                          : undefined,
                    });
                  }}
                  hint="The crown clade's name must be registered (Arts. 10.4, 10.5)."
                />
              )}
              <TextField
                label="Definition"
                required
                multiline
                path="definition.text"
                value={r.definition.text}
                onChange={(text) => setDefinition({ text })}
                hint="As it will be published, in English or Latin (Art. 9.3). Put taxon names between underscores for italics."
              />
              {abbreviatedField}
              {/* A panclade name's definition has none (Art. 10.5); the field stays while one is
                  filled in, so it can be removed. */}
              {(!pan || r.definition.qualifyingClause) && (
                <TextField
                  label="Qualifying clause"
                  optional
                  path="definition.qualifyingClause"
                  value={r.definition.qualifyingClause}
                  onChange={(qualifyingClause) => setDefinition({ qualifyingClause })}
                  hint="If the definition has one (Art. 11.12)."
                />
              )}
              {crown && (
                <TextField
                  label='What "extant" means'
                  optional
                  multiline
                  value={r.definition.extantMeaning}
                  onChange={(extantMeaning) => setDefinition({ extantMeaning })}
                  hint="If the definition says (Arts. 9.11, 9.12)."
                />
              )}
            </div>
          </Section>

          {r.definition.type !== "crown-based-total-clade" && (
            <Section
              id="specifiers"
              title="Specifiers"
              issues={issuesIn("specifiers")}
              intro="The species, specimens and apomorphies the definition refers to (Art. 11)."
            >
              <ListEditor
                items={r.definition.specifiers}
                onChange={(specifiers) => setDefinition({ specifiers })}
                title={specifierTitle}
                noun="specifier"
                path="definition.specifiers"
                addLabel="Add a specifier"
                create={() =>
                  emptySpecifier(
                    "species",
                    r.definition.specifiers.some((s) => s.role === "internal") &&
                      /^maximum/.test(r.definition.type)
                      ? "external"
                      : "internal",
                    crown ? true : undefined,
                  )
                }
                render={(s, change) => (
                  <SpecifierEditor specifier={s} onChange={change} crown={crown} />
                )}
              />
            </Section>
          )}

          <Section
            id="phylogeny"
            title="Reference phylogeny"
            issues={issuesIn("phylogeny")}
            intro="The phylogeny/ies that provide the context for application of the definition, with the primary phylogeny listed first. If there are no relevant published phylogenies, a statement about the distribution of apomorphies supporting the clade may be provided instead. (Art. 9.13, Rec. 9.13B)"
          >
            <ListEditor
              items={r.definition.referencePhylogenies}
              onChange={(referencePhylogenies) => setDefinition({ referencePhylogenies })}
              title={(_, i) => (i === 0 ? "Primary reference phylogeny" : `Phylogeny ${i + 1}`)}
              noun="phylogeny"
              path="definition.referencePhylogenies"
              addLabel="Add a reference phylogeny"
              create={() => ({ kind: "publication" as const, publication: emptyPublication() })}
              render={(p, change) => <PhylogenyEditor phylogeny={p} onChange={change} />}
            />
            {!r.definition.referencePhylogenies.length && (
              <div className={fieldStyles.grid} style={{ marginTop: "1.5rem" }}>
                <TextField
                  label="Distribution of supporting apomorphies"
                  multiline
                  optional
                  value={r.definition.apomorphyStatement}
                  onChange={(apomorphyStatement) => setDefinition({ apomorphyStatement })}
                  hint="Only if no reference phylogeny is cited (Art. 9.13)."
                />
              </div>
            )}
          </Section>

          <Section
            id="publication"
            title="Publication"
            issues={issuesIn("publication")}
            intro="Names may be registered before the work establishing them is published. The registration number stays temporary until it is, and you confirm the published definition matches (Art. 8.1)."
          >
            <div className={fieldStyles.grid}>
              <Checkbox
                label="The work establishing this name is already published or in press"
                checked={!!r.publication}
                onChange={(published) =>
                  update({ publication: published ? emptyPublication() : undefined })
                }
              />
              {r.publication && (
                <div className={styles.block}>
                  <IssueScope path="publication">
                    <PublicationEditor
                      publication={r.publication}
                      onChange={(publication) => update({ publication })}
                    />
                  </IssueScope>
                </div>
              )}
            </div>
          </Section>

          <Section id="comments" title="Comments" issues={[]}>
            <div className={fieldStyles.grid}>
              <TextField
                label="Authors' comments"
                multiline
                optional
                value={r.authorComments}
                onChange={(authorComments) => update({ authorComments })}
                hint="Shown publicly with the registration (App. A)."
              />
            </div>
          </Section>
        </div>
      </IssueProvider>

      <aside className={styles.panel} aria-label="Save and submit">
        <h2>{r.id ? "Your draft" : "New registration"}</h2>
        <ol className={styles.contents}>
          {SECTIONS.filter(
            (s) => s.id !== "specifiers" || r.definition.type !== "crown-based-total-clade",
          ).map((s) => {
            const count = errors.filter((i) => sectionOf(i) === s.id).length;
            return (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
                {count ? (
                  <span className={styles.count}>{count} needed</span>
                ) : (
                  <span className={styles.done}>
                    <span aria-hidden>✓</span>
                    <span className={css({ srOnly: true })}>complete</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {result && !result.ok && (
          <p className={cx(note())} role="alert">
            {result.error}
          </p>
        )}
        {/* Always present, so screen readers announce what saving found. */}
        <p className={styles.muted} role="status">
          {result?.ok && !dirty && !pending ? savedMessage : ""}
        </p>
        <div className={styles.buttons}>
          <button
            type="submit"
            className={button({ variant: "secondary" })}
            aria-disabled={pending || undefined}
          >
            {pending ? "Saving…" : "Save draft"}
          </button>
          <button
            type="button"
            className={button()}
            aria-disabled={pending || errors.length > 0 || undefined}
            aria-describedby="submit-help"
            onClick={() => save(true)}
          >
            Submit for review
          </button>
        </div>
        <p id="submit-help" className={styles.muted}>
          {errors.length
            ? "You can save at any time. Once nothing required is missing, you can submit it for review."
            : "Reviewers will check it and register it, or return it to you with comments."}
        </p>
        <p className={styles.muted}>
          <Link href="/submit">Your registrations</Link>
        </p>
      </aside>
    </form>
  );
}
