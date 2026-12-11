"use server";

import {
  crownCladeName as findCrownCladeName,
  db,
  findSameSpelling,
  saveDraft,
  savePublication,
  submitRegistration,
  SubmissionError,
  type SameSpelling,
} from "@ispn/regnum-db";
import { NameRegistration, Publication, type PersonName } from "@ispn/regnum-schema";
import { revalidatePath } from "next/cache";
import { isRegistrationId } from "@/lib/ids";
import { forgetRecords } from "@/lib/records";
import { requireSubmitter } from "@/lib/submitter";
import { speciesSaved } from "./form/species";

/** What the submitter writes; everything else about a registration is the registry's. */
const Content = NameRegistration.pick({
  id: true,
  name: true,
  definition: true,
  definitionalAuthors: true,
  publication: true,
  authorComments: true,
});

type SubmitterContent = Pick<
  NameRegistration,
  "id" | "name" | "definition" | "definitionalAuthors" | "publication" | "authorComments"
>;

/** Whether a person's name was left blank: a spare or cleared row of the form. */
const blank = (p: PersonName) => !p.family.trim() && !p.given?.trim();

/** A publication without the people left blank. */
function withoutBlanks(p: Publication): Publication;
function withoutBlanks(p: Publication | undefined): Publication | undefined;
function withoutBlanks(p: Publication | undefined): Publication | undefined {
  if (!p) return p;
  const editors = p.editors?.filter((e) => !blank(e));
  return {
    ...p,
    authors: p.authors.filter((a) => !blank(a)),
    editors: editors?.length ? editors : undefined,
  };
}

/** The content tidied for saving: people left blank removed, species names normalized. */
function tidy(c: SubmitterContent): SubmitterContent {
  const { name, definition } = c;
  return {
    ...c,
    publication: withoutBlanks(c.publication),
    name:
      name.type === "converted"
        ? {
            ...name,
            preexisting: {
              ...name.preexisting,
              authors: name.preexisting.authors.filter((a) => !blank(a)),
              ...(name.preexisting.parenthetical && {
                parenthetical: {
                  ...name.preexisting.parenthetical,
                  authors: name.preexisting.parenthetical.authors.filter((a) => !blank(a)),
                },
              }),
              publication: withoutBlanks(name.preexisting.publication),
            },
          }
        : name,
    definition: {
      ...definition,
      specifiers: definition.specifiers.map((s) =>
        s.kind === "species"
          ? { ...s, name: speciesSaved(s.name) }
          : s.kind === "specimen" && s.typifies
            ? { ...s, typifies: { ...s.typifies, name: speciesSaved(s.typifies.name) } }
            : s,
      ),
      referencePhylogenies: definition.referencePhylogenies.map((p) =>
        p.kind === "publication" ? { ...p, publication: withoutBlanks(p.publication) } : p,
      ),
    },
  };
}

export type SaveResult =
  { ok: true; id: string; sameSpelling: SameSpelling[] } | { ok: false; error: string };

async function save(input: unknown): Promise<SaveResult> {
  const { submitter } = await requireSubmitter("/submit");
  const parsed = Content.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return {
      ok: false,
      error: `The form couldn't be read${first ? ` (${first.path.join(".")}: ${first.message})` : ""}.`,
    };
  }
  if (parsed.data.id && !isRegistrationId(parsed.data.id)) {
    return { ok: false, error: "No such registration." };
  }
  try {
    const id = await saveDraft(
      db(),
      {
        ...tidy(parsed.data),
        kind: "name",
        status: "draft",
        history: [],
        submitterId: submitter.id,
        annotations: [],
      },
      submitter,
    );
    const sameSpelling = await findSameSpelling(db(), parsed.data.name.spelling, id);
    revalidatePath("/submit");
    return { ok: true, id, sameSpelling };
  } catch (e) {
    if (e instanceof SubmissionError) return { ok: false, error: e.message };
    throw e;
  }
}

/** Saves the submitter's draft (creating it the first time). */
export async function saveDraftAction(input: unknown): Promise<SaveResult> {
  return save(input);
}

/** Saves the submitter's draft, then submits it for review. */
export async function submitAction(input: unknown): Promise<SaveResult> {
  const saved = await save(input);
  if (!saved.ok) return saved;
  const { submitter } = await requireSubmitter("/submit");
  try {
    await submitRegistration(db(), saved.id, submitter);
  } catch (e) {
    if (e instanceof SubmissionError) return { ok: false, error: e.message };
    throw e;
  }
  revalidatePath("/submit");
  revalidatePath("/review");
  return saved;
}

/**
 * The name of a registered crown clade, by its registration number, for a crown-based total-clade
 * definition: its abbreviated form ("total ∇ of X"), a Pan- name's definition, and the checks of
 * checkCrownClade, which submitting repeats. Only names shown publicly.
 */
export async function crownCladeName(number: number): Promise<string | undefined> {
  await requireSubmitter("/submit");
  return findCrownCladeName(db(), number);
}

export type PublicationResult = { ok: true } | { ok: false; error: string };

/**
 * Saves the publication of the submitter's registered name: added once the work is accepted or
 * published, or corrected. It shows on the public record, so that is refreshed.
 */
export async function savePublicationAction(
  id: string,
  input: unknown,
): Promise<PublicationResult> {
  const { submitter } = await requireSubmitter(`/submit/${id}`);
  if (!isRegistrationId(id)) return { ok: false, error: "No such registration." };
  const parsed = Publication.optional().safeParse(input);
  if (!parsed.success) return { ok: false, error: "The form couldn't be read." };
  try {
    await savePublication(db(), id, submitter, withoutBlanks(parsed.data));
  } catch (e) {
    if (e instanceof SubmissionError) return { ok: false, error: e.message };
    throw e;
  }
  forgetRecords();
  revalidatePath("/", "layout");
  return { ok: true };
}
