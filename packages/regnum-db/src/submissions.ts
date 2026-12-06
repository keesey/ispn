import {
  checkCrownClade,
  validateRegistration,
  type NameRegistration,
  type Publication,
  type Registration,
  type RegistrationStatus,
} from "@ispn/regnum-schema";
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import type { Db } from "./client.ts";
import {
  insertContent,
  insertOptionalPublication,
  insertRegistration,
  loadRegistration,
  loadRegistrations,
  type Tx,
} from "./registrations.ts";
import * as t from "./schema.ts";

/**
 * The submission form's side of the workflow (packages/regnum-schema, RegistrationStatus): a
 * submitter's drafts, saving them, and submitting them for review. Reviewers take it from there
 * (review.ts).
 */

/** Statuses in which the submitter may change a registration: their draft, or one sent back. */
export const EDITABLE_STATUSES: readonly RegistrationStatus[] = ["draft", "returned"];

export class SubmissionError extends Error {}

/**
 * Who is submitting: their own submitter id ("orcid:<iD>"), which new drafts and status changes
 * record, and every submitter id whose registrations are theirs: their own and those of the old
 * accounts they hold (legacy.ts, submitterIds).
 */
export interface Submitter {
  id: string;
  ids: readonly string[];
}

const owns = (submitter: Submitter, submitterId: string) => submitter.ids.includes(submitterId);

/** A submitter's registrations, whatever their status, most recently changed first. */
export async function loadSubmissions(db: Db, submitter: Submitter): Promise<Registration[]> {
  const registrations = await loadRegistrations(
    db,
    inArray(t.registrations.submitterId, [...submitter.ids]),
  );
  const lastChange = (r: Registration) => r.history.at(-1)?.at ?? "";
  return registrations.sort((a, b) => lastChange(b).localeCompare(lastChange(a)));
}

/**
 * The submitter's registration, if it is theirs and they may change it; otherwise a
 * SubmissionError. Locks the row until the transaction ends.
 */
async function lockEditable(tx: Tx, id: string, submitter: Submitter) {
  const [row] = await tx
    .select({
      status: t.registrations.status,
      submitterId: t.registrations.submitterId,
      publicationId: t.registrations.publicationId,
    })
    .from(t.registrations)
    .where(eq(t.registrations.id, id))
    .for("update");
  if (!row || !owns(submitter, row.submitterId)) throw new SubmissionError("No such registration.");
  if (!EDITABLE_STATUSES.includes(row.status)) {
    throw new SubmissionError(`A ${row.status} registration can't be changed.`);
  }
  return row;
}

/**
 * How many drafts one submitter may have at once. Anyone with an ORCID iD can sign in, so this
 * keeps a single account (or a script using one) from filling the database.
 */
export const MAX_DRAFTS = 50;

/**
 * Saves a submitter's name registration. Without an id, it is a new draft; otherwise it replaces
 * the name, definition and authors of their draft or returned registration, keeping its status,
 * number and history. What the submitter doesn't control (status, number, annotations,
 * attachments, conservation) is never taken from `r`. Returns the registration's id.
 */
export async function saveDraft(
  db: Db,
  r: NameRegistration,
  submitter: Submitter,
): Promise<string> {
  const submitterId = submitter.id;
  const content: NameRegistration = {
    ...r,
    name: { ...r.name, conservation: undefined },
  };

  if (!r.id) {
    const [{ drafts }] = (await db
      .select({ drafts: sql<number>`count(*)::int` })
      .from(t.registrations)
      .where(
        and(eq(t.registrations.submitterId, submitterId), eq(t.registrations.status, "draft")),
      )) as [{ drafts: number }];
    if (drafts >= MAX_DRAFTS) {
      throw new SubmissionError(
        `You have ${drafts} drafts, the most allowed at once. Finish and submit some of them before starting another.`,
      );
    }
    return insertRegistration(db, {
      ...content,
      id: "",
      number: undefined,
      status: "draft",
      history: [{ at: new Date().toISOString(), to: "draft", by: submitterId }],
      registeredOn: undefined,
      submitterId,
      annotations: [],
      attachments: [],
    });
  }

  return db.transaction(async (tx) => {
    const current = await lockEditable(tx, r.id, submitter);

    // Publications belong to one registration each: collect the old ones to delete once
    // nothing refers to them.
    const id = r.id;
    const [name] = await tx
      .select({
        preexisting: t.names.preexistingPublicationId,
        replaced: t.names.replacedPublicationId,
      })
      .from(t.names)
      .where(eq(t.names.registrationId, id));
    const phylogenies = await tx
      .select({ id: t.referencePhylogenies.publicationId })
      .from(t.referencePhylogenies)
      .where(eq(t.referencePhylogenies.registrationId, id));
    const images = await tx
      .select({ id: t.specifiers.publishedImageId })
      .from(t.specifiers)
      .where(eq(t.specifiers.registrationId, id));
    const oldPublications = [
      current.publicationId,
      name?.preexisting,
      name?.replaced,
      ...phylogenies.map((p) => p.id),
      ...images.map((p) => p.id),
    ].filter((p): p is string => !!p);

    await tx.delete(t.names).where(eq(t.names.registrationId, id));
    await tx.delete(t.definitions).where(eq(t.definitions.registrationId, id));
    await tx.delete(t.specifiers).where(eq(t.specifiers.registrationId, id));
    await tx.delete(t.referencePhylogenies).where(eq(t.referencePhylogenies.registrationId, id));
    await tx.delete(t.registrationAuthors).where(eq(t.registrationAuthors.registrationId, id));

    await tx
      .update(t.registrations)
      .set({
        publicationId: await insertOptionalPublication(tx, content.publication),
        authorComments: content.authorComments ?? null,
        updatedAt: new Date(),
      })
      .where(eq(t.registrations.id, id));
    if (oldPublications.length) {
      await tx.delete(t.publications).where(inArray(t.publications.id, oldPublications));
    }

    await insertContent(tx, id, content);
    return id;
  });
}

/**
 * Submits a submitter's draft or returned registration for review, if it meets the Code's
 * requirements (validateRegistration finds no errors). Otherwise a SubmissionError.
 */
export async function submitRegistration(db: Db, id: string, submitter: Submitter): Promise<void> {
  const registration = await loadRegistration(db, { id });
  const number = registration?.definition.crownClade?.number;
  const crown = number ? { number, name: await crownCladeName(db, number) } : undefined;
  const errors = registration
    ? [
        ...validateRegistration(registration),
        ...(registration.kind === "name" ? checkCrownClade(registration, crown) : []),
      ].filter((i) => i.severity === "error")
    : [];
  if (errors.length) {
    throw new SubmissionError(
      `It can't be submitted yet: ${errors.length} ${errors.length === 1 ? "problem needs" : "problems need"} fixing.`,
    );
  }
  await db.transaction(async (tx) => {
    const current = await lockEditable(tx, id, submitter);
    await tx
      .update(t.registrations)
      .set({ status: "submitted", updatedAt: new Date() })
      .where(eq(t.registrations.id, id));
    await tx.insert(t.statusEvents).values({
      registrationId: id,
      at: new Date(),
      from: current.status,
      to: "submitted",
      by: submitter.id,
    });
  });
}

/**
 * The name of the crown clade a crown-based total-clade definition cites, by its registration
 * number: undefined unless a name with that number is registered or published (Arts. 10.4, 10.5).
 */
export async function crownCladeName(db: Db, number: number): Promise<string | undefined> {
  if (!Number.isInteger(number) || number <= 0) return undefined;
  const r = await loadRegistration(db, { number });
  return r?.kind === "name" && (r.status === "registered" || r.status === "published")
    ? r.name.spelling
    : undefined;
}

/**
 * Adds, replaces or removes the publication of a submitter's registered name, which is all they may
 * change once it is registered: the rest was reviewed, and once the work is published reviewers
 * confirm it matches (Art. 8.1). Otherwise a SubmissionError.
 */
export async function savePublication(
  db: Db,
  id: string,
  submitter: Submitter,
  publication: Publication | undefined,
): Promise<void> {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        status: t.registrations.status,
        submitterId: t.registrations.submitterId,
        publicationId: t.registrations.publicationId,
      })
      .from(t.registrations)
      .where(eq(t.registrations.id, id))
      .for("update");
    if (!row || !owns(submitter, row.submitterId))
      throw new SubmissionError("No such registration.");
    if (row.status !== "registered") {
      throw new SubmissionError(`A ${row.status} registration's publication can't be changed.`);
    }
    await tx
      .update(t.registrations)
      .set({
        publicationId: await insertOptionalPublication(tx, publication),
        updatedAt: new Date(),
      })
      .where(eq(t.registrations.id, id));
    if (row.publicationId) {
      await tx.delete(t.publications).where(eq(t.publications.id, row.publicationId));
    }
  });
}

/** Statuses others' registrations are compared against: not drafts, nor the ones turned down. */
const COMPARED: RegistrationStatus[] = ["submitted", "returned", "registered", "published"];

export interface SameSpelling {
  id: string;
  number: number | null;
  status: RegistrationStatus;
  spelling: string;
}

/**
 * Other registrations of a name spelled the same, ignoring case: App. A, part I, "the author will
 * be warned" (homonyms, Art. 13.4).
 */
export async function findSameSpelling(
  db: Db,
  spelling: string,
  exceptId?: string,
): Promise<SameSpelling[]> {
  if (!spelling.trim()) return [];
  return db
    .select({
      id: t.registrations.id,
      number: t.registrations.number,
      status: t.registrations.status,
      spelling: t.names.spelling,
    })
    .from(t.names)
    .innerJoin(t.registrations, eq(t.registrations.id, t.names.registrationId))
    .where(
      and(
        sql`lower(${t.names.spelling}) = lower(${spelling.trim()})`,
        inArray(t.registrations.status, COMPARED),
        exceptId ? ne(t.registrations.id, exceptId) : undefined,
      ),
    )
    .orderBy(t.registrations.number);
}
