import type {
  Author,
  CladeName,
  ConservationStatus,
  Definition,
  EmendationRegistration,
  NameRegistration,
  PreexistingName,
  Publication,
  ReferencePhylogeny,
  Registration,
  RegistrationNumber,
  Specifier,
  TaxonomicRecord,
} from "@ispn/regnum-schema";
import { and, asc, eq, inArray, isNotNull, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { Db } from "./client.ts";
import * as t from "./schema.ts";

/**
 * Registrations in and out of the database, as the model's Registration objects: the importer,
 * the submission form and the pages use these rather than the tables directly.
 */

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Writer = Db | Tx;

/** Leaves out undefined values, which the model uses for absent fields. */
function defined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}
const orUndefined = <T>(value: T | null): T | undefined => (value === null ? undefined : value);

async function insertPublication(w: Writer, p: Publication): Promise<string> {
  const [row] = await w
    .insert(t.publications)
    .values({ ...p, editors: p.editors ?? null, seriesEditors: p.seriesEditors ?? null })
    .returning({ id: t.publications.id });
  return row!.id;
}

export async function insertOptionalPublication(w: Writer, p: Publication | undefined) {
  return p ? insertPublication(w, p) : null;
}

// ── Taxonomic records ─────────────────────────────────────────────────────────────────────

/** A namespace, as the model names it: its database's abbreviation and its own name. */
const namespaceKey = (database: string, namespace: string) => `${database}\u0000${namespace}`;

/** A taxonomic record's namespace id. */
type NamespaceId = (record: TaxonomicRecord) => string;

/** Looks up the namespaces a registration's taxonomic records name. Unknown ones are errors. */
async function namespaceIds(w: Writer, r: Registration): Promise<NamespaceId> {
  const named = [
    r.kind === "name" && r.name.type === "converted"
      ? r.name.preexisting.taxonomicRecords
      : undefined,
    ...r.definition.specifiers.map((s) => (s.kind === "species" ? s.taxonomicRecords : undefined)),
  ].some((records) => records?.length);
  const ids = new Map(
    named ? (await namespaces(w)).map((n) => [namespaceKey(n.database, n.namespace), n.id]) : [],
  );
  return (record) => {
    const id = ids.get(namespaceKey(record.database, record.namespace));
    if (!id) {
      throw new Error(`No taxonomic namespace "${record.namespace}" in "${record.database}"`);
    }
    return id;
  };
}

/** Every namespace, with its database's abbreviation. */
function namespaces(w: Writer) {
  return w
    .select({
      id: t.taxonomicNamespaces.id,
      database: t.taxonomicDatabases.abbreviation,
      namespace: t.taxonomicNamespaces.name,
    })
    .from(t.taxonomicNamespaces)
    .innerJoin(t.taxonomicDatabases, eq(t.taxonomicDatabases.id, t.taxonomicNamespaces.databaseId));
}

/** Rows of taxonomic records as the model gives them, by database and namespace; none if empty. */
type ToRecords = (
  rows: { namespaceId: string; externalId: string }[] | undefined,
) => TaxonomicRecord[] | undefined;

async function recordLoader(db: Db): Promise<ToRecords> {
  const byId = new Map((await namespaces(db)).map(({ id, ...rest }) => [id, rest]));
  return (rows) => {
    const records = (rows ?? []).flatMap((row) => {
      const namespace = byId.get(row.namespaceId);
      return namespace ? [{ ...namespace, id: row.externalId }] : [];
    });
    records.sort(
      (a, b) => a.database.localeCompare(b.database) || a.namespace.localeCompare(b.namespace),
    );
    return records.length ? records : undefined;
  };
}

function specifierRow(registrationId: string, position: number, s: Specifier) {
  const base = {
    registrationId,
    position,
    kind: s.kind,
    role: s.role,
    extant: s.extant,
    links: s.links,
  };
  switch (s.kind) {
    case "species":
      return {
        ...base,
        speciesName: s.name,
        speciesAuthors: s.authors,
        speciesYear: s.year,
        speciesParenthetical: s.parenthetical,
        speciesCode: s.code,
      };
    case "specimen":
      return {
        ...base,
        typifiedName: s.typifies?.name,
        typifiedAuthors: s.typifies?.authors,
        typifiedYear: s.typifies?.year,
        typifiedParenthetical: s.typifies?.parenthetical,
        typifiedCode: s.typifies?.code,
        typeKind: s.typifies?.typeKind,
        repository: s.repository,
        collectionData: s.collectionData,
        description: s.description,
      };
    case "apomorphy":
      return {
        ...base,
        apomorphyName: s.name,
        description: s.description,
      };
  }
}

/**
 * Saves a new registration and everything belonging to it, in one transaction. Returns its id.
 * Drafts are updated by saveDraft (submissions.ts).
 */
export async function insertRegistration(db: Db, r: Registration): Promise<string> {
  return db.transaction(async (tx) => {
    const publicationId = await insertOptionalPublication(tx, r.publication);
    const [row] = await tx
      .insert(t.registrations)
      .values({
        ...(r.id ? { id: r.id } : {}),
        kind: r.kind,
        number: r.number?.value,
        numberPermanent: r.number?.permanent ?? false,
        status: r.status,
        publicationId,
        authorComments: r.authorComments,
        registeredOn: r.registeredOn,
        submitterId: r.submitterId,
        ...(r.kind === "emendation"
          ? {
              emendsId: r.emends.id || null,
              emendationType: r.emendationType,
            }
          : {}),
      })
      .returning({ id: t.registrations.id });
    const id = row!.id;

    await insertContent(tx, id, r);

    if (r.history.length) {
      await tx.insert(t.statusEvents).values(
        r.history.map((e) => ({
          registrationId: id,
          at: new Date(e.at),
          from: e.from,
          to: e.to,
          by: e.by,
          comment: e.comment,
        })),
      );
    }
    for (const a of r.annotations) {
      await tx.insert(t.annotations).values({
        registrationId: id,
        kind: a.kind,
        date: a.date,
        text: a.text,
        sourceId: await insertOptionalPublication(tx, a.source),
        by: a.by,
      });
    }
    return id;
  });
}

/**
 * What a submitter writes: the name, the definition and the authors. The submission form
 * replaces these whole when a draft is saved (submissions.ts).
 */
export async function insertContent(tx: Tx, id: string, r: Registration) {
  const namespaceId = await namespaceIds(tx, r);
  if (r.kind === "name") await insertName(tx, id, r.name, namespaceId);
  await insertDefinition(tx, id, r.definition, namespaceId);

  const authors = [
    ...r.definitionalAuthors.map((a, position) => authorRow(id, "definitional", position, a)),
    ...(r.kind === "name" && r.name.type === "replacement"
      ? r.name.nominalAuthors.map((a, position) => authorRow(id, "nominal", position, a))
      : []),
  ];
  if (authors.length) await tx.insert(t.registrationAuthors).values(authors);
}

function authorRow(
  registrationId: string,
  role: "definitional" | "nominal",
  position: number,
  a: Author,
) {
  return { registrationId, role, position, ...a };
}

async function insertName(tx: Tx, registrationId: string, n: CladeName, namespaceId: NamespaceId) {
  const base = { registrationId, spelling: n.spelling, type: n.type };
  if (n.type === "converted") {
    const p = n.preexisting;
    await tx.insert(t.names).values({
      ...base,
      preexistingSpelling: p.spelling,
      preexistingAuthors: p.authors,
      preexistingParenthetical: p.parenthetical,
      preexistingPublicationId: await insertPublication(tx, p.publication),
      preexistingCode: p.code,
    });
  } else if (n.type === "replacement") {
    await tx.insert(t.names).values({
      ...base,
      replacedId: n.replaced.id || null,
      replacedNumber: n.replaced.number,
      replacedSpelling: n.replaced.spelling,
      replacedPublicationId: await insertPublication(tx, n.replaced.publication),
    });
  } else {
    await tx.insert(t.names).values(base);
  }
  const records = n.type === "converted" ? n.preexisting.taxonomicRecords : undefined;
  if (records?.length) {
    await tx.insert(t.nameTaxonomicRecords).values(
      records.map((record) => ({
        registrationId,
        namespaceId: namespaceId(record),
        externalId: record.id,
      })),
    );
  }
  if (n.conservation) {
    await tx.insert(t.conservation).values({
      registrationId,
      status: n.conservation.status,
      conditional: n.conservation.conditional,
      decisionId: await insertPublication(tx, n.conservation.decision),
    });
    // Conserved against / suppressed in favour of: rows for those already in the database.
    const others = n.conservation.relativeTo.filter((ref) => ref.id);
    if (others.length) {
      await tx
        .insert(t.conservationRelative)
        .values(others.map((ref) => ({ registrationId, otherId: ref.id })));
    }
  }
}

async function insertDefinition(
  tx: Tx,
  registrationId: string,
  d: Definition,
  namespaceId: NamespaceId,
) {
  await tx.insert(t.definitions).values({
    registrationId,
    type: d.type,
    typeDescription: d.typeDescription,
    text: d.text,
    abbreviated: d.abbreviated,
    qualifyingClause: d.qualifyingClause,
    crownCladeId: d.crownClade?.id || null,
    crownCladeNumber: d.crownClade?.number,
    apomorphyStatement: d.apomorphyStatement,
    extantMeaning: d.extantMeaning,
  });
  if (d.specifiers.length) {
    const rows = await tx
      .insert(t.specifiers)
      .values(d.specifiers.map((s, position) => specifierRow(registrationId, position, s)))
      .returning({ id: t.specifiers.id, position: t.specifiers.position });
    const records = rows.flatMap(({ id, position }) => {
      const s = d.specifiers[position];
      return s?.kind === "species"
        ? (s.taxonomicRecords ?? []).map((record) => ({
            specifierId: id,
            namespaceId: namespaceId(record),
            externalId: record.id,
          }))
        : [];
    });
    if (records.length) await tx.insert(t.specifierTaxonomicRecords).values(records);
  }
  for (const [position, p] of d.referencePhylogenies.entries()) {
    const base = { registrationId, position, kind: p.kind };
    await tx.insert(t.referencePhylogenies).values(
      p.kind === "publication"
        ? { ...base, publicationId: await insertPublication(tx, p.publication), figure: p.figure }
        : p.kind === "url"
          ? { ...base, url: p.url }
          : {
              ...base,
              accession: p.accession,
              repository: p.repository,
              repositoryUrl: p.repositoryUrl,
            },
    );
  }
}

// ── Reading ────────────────────────────────────────────────────────────────────────────────

function toPublication(row: typeof t.publications.$inferSelect): Publication {
  return defined({
    type: row.type,
    authors: row.authors,
    date: orUndefined(row.date),
    yearSuffix: orUndefined(row.yearSuffix),
    title: row.title,
    journal: orUndefined(row.journal),
    volume: orUndefined(row.volume),
    issue: orUndefined(row.issue),
    bookTitle: orUndefined(row.bookTitle),
    editors: orUndefined(row.editors),
    seriesEditors: orUndefined(row.seriesEditors),
    edition: orUndefined(row.edition),
    publisher: orUndefined(row.publisher),
    place: orUndefined(row.place),
    pages: orUndefined(row.pages),
    doi: orUndefined(row.doi),
    isbn: orUndefined(row.isbn),
    issn: orUndefined(row.issn),
    url: orUndefined(row.url),
  });
}

function toSpecifier(
  row: typeof t.specifiers.$inferSelect,
  records: TaxonomicRecord[] | undefined,
): Specifier {
  const base = defined({ role: row.role, extant: orUndefined(row.extant), links: row.links });
  switch (row.kind) {
    case "species":
      return defined({
        kind: "species" as const,
        ...base,
        name: row.speciesName ?? "",
        authors: row.speciesAuthors ?? "",
        year: row.speciesYear ?? "",
        parenthetical: orUndefined(row.speciesParenthetical),
        code: orUndefined(row.speciesCode),
        taxonomicRecords: records,
      });
    case "specimen":
      return defined({
        kind: "specimen" as const,
        ...base,
        typifies: row.typifiedName
          ? defined({
              name: row.typifiedName,
              authors: row.typifiedAuthors ?? "",
              year: row.typifiedYear ?? "",
              parenthetical: orUndefined(row.typifiedParenthetical),
              code: orUndefined(row.typifiedCode),
              typeKind: orUndefined(row.typeKind),
            })
          : undefined,
        repository: orUndefined(row.repository),
        collectionData: orUndefined(row.collectionData),
        description: orUndefined(row.description),
      });
    case "apomorphy":
      return defined({
        kind: "apomorphy" as const,
        ...base,
        name: orUndefined(row.apomorphyName),
        description: row.description ?? "",
      });
  }
}

function toAuthor(row: typeof t.registrationAuthors.$inferSelect): Author {
  return defined({
    family: row.family,
    given: orUndefined(row.given),
    suffix: orUndefined(row.suffix),
    orcid: orUndefined(row.orcid),
    email: row.email,
    mailingAddress: orUndefined(row.mailingAddress),
    phone: orUndefined(row.phone),
    fax: orUndefined(row.fax),
    homepage: orUndefined(row.homepage),
  });
}

function toPhylogeny(
  row: typeof t.referencePhylogenies.$inferSelect,
  pub: (id: string | null) => Publication | undefined,
): ReferencePhylogeny {
  switch (row.kind) {
    case "publication":
      return defined({
        kind: "publication" as const,
        publication: pub(row.publicationId) ?? EMPTY_PUBLICATION,
        figure: orUndefined(row.figure),
      });
    case "url":
      return { kind: "url" as const, url: row.url ?? "" };
    case "accession":
      return {
        kind: "accession" as const,
        accession: row.accession ?? "",
        repository: row.repository ?? "",
        repositoryUrl: row.repositoryUrl ?? "",
      };
  }
}

/** Rows grouped by registration, keeping their order. */
function byRegistration<R extends { registrationId: string }>(rows: R[]): Map<string, R[]> {
  const map = new Map<string, R[]>();
  for (const row of rows) {
    const list = map.get(row.registrationId);
    if (list) list.push(row);
    else map.set(row.registrationId, [row]);
  }
  return map;
}

const EMPTY_PUBLICATION: Publication = { type: "other", authors: [], title: "" };

/**
 * The registrations matching `where` (all of them, without it), with everything belonging to
 * each: a fixed number of queries however many there are.
 */
export async function loadRegistrations(db: Db, where?: SQL): Promise<Registration[]> {
  const regs = await db
    .select()
    .from(t.registrations)
    .where(where)
    .orderBy(asc(t.registrations.number));
  if (!regs.length) return [];
  const ids = regs.map((r) => r.id);
  const of = <C extends AnyPgColumn>(column: C) => inArray(column, ids);

  const [
    nameRows,
    definitionRows,
    specifierRows,
    phylogenyRows,
    authorRows,
    events,
    annotationRows,
    conservationRows,
    relativeRows,
    nameRecordRows,
    specifierRecordRows,
    toRecords,
  ] = await Promise.all([
    db.select().from(t.names).where(of(t.names.registrationId)),
    db.select().from(t.definitions).where(of(t.definitions.registrationId)),
    db
      .select()
      .from(t.specifiers)
      .where(of(t.specifiers.registrationId))
      .orderBy(asc(t.specifiers.position)),
    db
      .select()
      .from(t.referencePhylogenies)
      .where(of(t.referencePhylogenies.registrationId))
      .orderBy(asc(t.referencePhylogenies.position)),
    db
      .select()
      .from(t.registrationAuthors)
      .where(of(t.registrationAuthors.registrationId))
      .orderBy(asc(t.registrationAuthors.position)),
    db
      .select()
      .from(t.statusEvents)
      .where(of(t.statusEvents.registrationId))
      .orderBy(asc(t.statusEvents.at)),
    db
      .select()
      .from(t.annotations)
      .where(of(t.annotations.registrationId))
      .orderBy(asc(t.annotations.createdAt)),
    db.select().from(t.conservation).where(of(t.conservation.registrationId)),
    db
      .select({
        registrationId: t.conservationRelative.registrationId,
        id: t.conservationRelative.otherId,
        number: t.registrations.number,
      })
      .from(t.conservationRelative)
      .innerJoin(t.registrations, eq(t.registrations.id, t.conservationRelative.otherId))
      .where(of(t.conservationRelative.registrationId)),
    db.select().from(t.nameTaxonomicRecords).where(of(t.nameTaxonomicRecords.registrationId)),
    db
      .select({
        specifierId: t.specifierTaxonomicRecords.specifierId,
        namespaceId: t.specifierTaxonomicRecords.namespaceId,
        externalId: t.specifierTaxonomicRecords.externalId,
      })
      .from(t.specifierTaxonomicRecords)
      .innerJoin(t.specifiers, eq(t.specifiers.id, t.specifierTaxonomicRecords.specifierId))
      .where(of(t.specifiers.registrationId)),
    recordLoader(db),
  ]);

  const publicationIds = new Set<string>();
  for (const pid of [
    ...regs.map((r) => r.publicationId),
    ...nameRows.flatMap((n) => [n.preexistingPublicationId, n.replacedPublicationId]),
    ...phylogenyRows.map((p) => p.publicationId),
    ...annotationRows.map((a) => a.sourceId),
    ...conservationRows.map((c) => c.decisionId),
  ]) {
    if (pid) publicationIds.add(pid);
  }
  const publications = new Map(
    publicationIds.size
      ? (
          await db
            .select()
            .from(t.publications)
            .where(inArray(t.publications.id, [...publicationIds]))
        ).map((row) => [row.id, toPublication(row)])
      : [],
  );
  const pub = (pid: string | null) => (pid ? publications.get(pid) : undefined);

  const names = new Map(nameRows.map((n) => [n.registrationId, n]));
  const definitions = new Map(definitionRows.map((d) => [d.registrationId, d]));
  const conservations = new Map(conservationRows.map((c) => [c.registrationId, c]));
  const specifiers = byRegistration(specifierRows);
  const phylogenies = byRegistration(phylogenyRows);
  const authors = byRegistration(authorRows);
  const history = byRegistration(events);
  const annotations = byRegistration(annotationRows);
  const relatives = byRegistration(relativeRows);
  const nameRecords = byRegistration(nameRecordRows);
  const specifierRecords = new Map<string, typeof specifierRecordRows>();
  for (const row of specifierRecordRows) {
    specifierRecords.set(row.specifierId, [...(specifierRecords.get(row.specifierId) ?? []), row]);
  }

  return regs.map((reg): Registration => {
    const { id } = reg;
    const definition = definitions.get(id);
    if (!definition) throw new Error(`Registration ${id} has no definition`);
    const authorsOf = (role: "definitional" | "nominal") =>
      (authors.get(id) ?? []).filter((a) => a.role === role).map(toAuthor);

    const base = defined({
      id,
      number:
        reg.number === null ? undefined : { value: reg.number, permanent: reg.numberPermanent },
      status: reg.status,
      history: (history.get(id) ?? []).map((e) =>
        defined({
          at: e.at.toISOString(),
          from: orUndefined(e.from),
          to: e.to,
          by: e.by,
          comment: orUndefined(e.comment),
        }),
      ),
      definition: defined({
        type: definition.type,
        typeDescription: orUndefined(definition.typeDescription),
        text: definition.text,
        abbreviated: orUndefined(definition.abbreviated),
        qualifyingClause: orUndefined(definition.qualifyingClause),
        specifiers: (specifiers.get(id) ?? []).map((s) =>
          toSpecifier(s, toRecords(specifierRecords.get(s.id))),
        ),
        crownClade:
          definition.crownCladeId || definition.crownCladeNumber !== null
            ? defined({
                id: definition.crownCladeId ?? "",
                number: orUndefined(definition.crownCladeNumber),
              })
            : undefined,
        referencePhylogenies: (phylogenies.get(id) ?? []).map((p) => toPhylogeny(p, pub)),
        apomorphyStatement: orUndefined(definition.apomorphyStatement),
        extantMeaning: orUndefined(definition.extantMeaning),
      }),
      definitionalAuthors: authorsOf("definitional"),
      publication: pub(reg.publicationId),
      authorComments: orUndefined(reg.authorComments),
      annotations: (annotations.get(id) ?? []).map((a) =>
        defined({
          kind: a.kind,
          date: a.date,
          text: a.text,
          source: pub(a.sourceId),
          by: a.by,
        }),
      ),
      registeredOn: orUndefined(reg.registeredOn),
      submitterId: reg.submitterId,
    });

    if (reg.kind === "emendation") {
      return defined({
        ...base,
        kind: "emendation" as const,
        emends: { id: reg.emendsId ?? "" },
        emendationType: reg.emendationType ?? "unrestricted",
      });
    }

    const name = names.get(id);
    if (!name) throw new Error(`Name registration ${id} has no name`);
    const c = conservations.get(id);
    const conservation: ConservationStatus | undefined = c
      ? defined({
          status: c.status,
          conditional: orUndefined(c.conditional),
          relativeTo: (relatives.get(id) ?? []).map((r) =>
            defined({ id: r.id, number: orUndefined(r.number) }),
          ),
          decision: pub(c.decisionId) ?? EMPTY_PUBLICATION,
        })
      : undefined;
    const nameBase = defined({
      spelling: name.spelling,
      conservation,
    });

    let cladeName: CladeName;
    if (name.type === "converted") {
      cladeName = {
        type: "converted",
        ...nameBase,
        preexisting: defined({
          spelling: name.preexistingSpelling ?? name.spelling,
          authors: name.preexistingAuthors ?? [],
          parenthetical: orUndefined(name.preexistingParenthetical),
          publication: pub(name.preexistingPublicationId) ?? EMPTY_PUBLICATION,
          code: orUndefined(name.preexistingCode) as PreexistingName["code"],
          taxonomicRecords: toRecords(nameRecords.get(id)),
        }),
      };
    } else if (name.type === "replacement") {
      cladeName = {
        type: "replacement",
        ...nameBase,
        replaced: defined({
          id: name.replacedId ?? "",
          number: orUndefined(name.replacedNumber),
          spelling: name.replacedSpelling ?? "",
          publication: pub(name.replacedPublicationId) ?? EMPTY_PUBLICATION,
        }),
        nominalAuthors: authorsOf("nominal"),
      };
    } else {
      cladeName = { type: "new", ...nameBase };
    }
    return { ...base, kind: "name", name: cladeName };
  });
}

/** A registration by id or registration number, with everything belonging to it. */
export async function loadRegistration(
  db: Db,
  key: { id: string } | { number: number },
): Promise<Registration | undefined> {
  const [registration] = await loadRegistrations(
    db,
    "id" in key ? eq(t.registrations.id, key.id) : eq(t.registrations.number, key.number),
  );
  return registration;
}

/** Every emendation of a registration's definition, whatever its status: for reviewers. */
export async function loadEmendationsOf(db: Db, id: string): Promise<EmendationRegistration[]> {
  const emendations = await loadRegistrations(
    db,
    and(eq(t.registrations.kind, "emendation"), eq(t.registrations.emendsId, id)),
  );
  return emendations.filter((r) => r.kind === "emendation");
}

// ── Public view ────────────────────────────────────────────────────────────────────────────

/** Statuses shown publicly: registered names are shown as not yet published (Rec. 8B). */
export const PUBLIC_STATUSES = ["registered", "published"] as const;

/** A registration as the public sees it: numbered, and without the fields marked PRIVATE. */
export type PublicRegistration = NameRegistration & { number: RegistrationNumber };

/** An emendation as the public sees it, shown with the name it emends. */
export type PublicEmendation = EmendationRegistration & { number: RegistrationNumber };

/** Without its contact details: only the name and ORCID iD are public. */
function publicAuthor(a: Author): Author {
  return defined({ family: a.family, given: a.given, suffix: a.suffix, orcid: a.orcid, email: "" });
}

/** Removes what the model marks PRIVATE: contact details, submitters, who did what. */
function publicView<R extends Registration>(r: R): R {
  const view = {
    ...r,
    history: r.history.map((e) => ({ ...e, by: "" })),
    definitionalAuthors: r.definitionalAuthors.map(publicAuthor),
    annotations: r.annotations.map((a) => ({ ...a, by: "" })),
    submitterId: "",
  };
  return view.kind === "name" && view.name.type === "replacement"
    ? {
        ...view,
        name: { ...view.name, nominalAuthors: view.name.nominalAuthors.map(publicAuthor) },
      }
    : view;
}

/** Public registrations of one kind: registered or published, and numbered. */
async function loadPublic(db: Db, kind: Registration["kind"]): Promise<Registration[]> {
  const registrations = await loadRegistrations(
    db,
    and(
      eq(t.registrations.kind, kind),
      inArray(t.registrations.status, [...PUBLIC_STATUSES]),
      isNotNull(t.registrations.number),
    ),
  );
  return registrations.filter((r) => !!r.number).map(publicView);
}

/** Every public name registration, by registration number. */
export async function loadPublicRegistrations(db: Db): Promise<PublicRegistration[]> {
  return (await loadPublic(db, "name")).filter(
    (r): r is PublicRegistration => r.kind === "name" && !!r.number,
  );
}

/** Every public emendation, by registration number (Arts. 15.8–15.14). */
export async function loadPublicEmendations(db: Db): Promise<PublicEmendation[]> {
  return (await loadPublic(db, "emendation")).filter(
    (r): r is PublicEmendation => r.kind === "emendation" && !!r.number,
  );
}
