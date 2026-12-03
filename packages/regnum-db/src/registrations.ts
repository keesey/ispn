import type {
  Author,
  CladeName,
  Definition,
  PreexistingName,
  Publication,
  ReferencePhylogeny,
  Registration,
  Specifier,
} from "@ispn/regnum-schema";
import { asc, eq } from "drizzle-orm";
import type { Db } from "./client.ts";
import * as t from "./schema.ts";

/**
 * Registrations in and out of the database, as the model's Registration objects: the importer,
 * the submission form and the pages use these rather than the tables directly.
 */

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Writer = Db | Tx;

/** Leaves out undefined values, which the model uses for absent fields. */
function defined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T;
}
const orUndefined = <T>(value: T | null): T | undefined => (value === null ? undefined : value);

async function insertPublication(w: Writer, p: Publication): Promise<string> {
  const [row] = await w
    .insert(t.publications)
    .values({ ...p, editors: p.editors ?? null })
    .returning({ id: t.publications.id });
  return row!.id;
}

async function insertOptionalPublication(w: Writer, p: Publication | undefined) {
  return p ? insertPublication(w, p) : null;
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
        speciesCode: s.code,
      };
    case "specimen":
      return {
        ...base,
        typifiedName: s.typifies?.name,
        typifiedAuthors: s.typifies?.authors,
        typifiedYear: s.typifies?.year,
        typifiedCode: s.typifies?.code,
        typeKind: s.typifies?.typeKind,
        repository: s.repository,
        collectionData: s.collectionData,
        description: s.description,
        imageAttachmentId: s.imageAttachmentId,
        justification: s.justification,
      };
    case "apomorphy":
      return {
        ...base,
        apomorphyName: s.name,
        description: s.description,
        requiredAspects: s.requiredAspects,
        imageAttachmentId: s.imageAttachmentId,
      };
  }
}

/**
 * Saves a new registration and everything belonging to it, in one transaction. Returns its id.
 * (Updating an existing registration comes with the submission form.)
 */
export async function insertRegistration(db: Db, r: Registration): Promise<string> {
  return db.transaction(async (tx) => {
    const publicationId = await insertOptionalPublication(tx, r.publication);
    const cpnDecisionId =
      r.kind === "emendation" ? await insertOptionalPublication(tx, r.cpnDecision) : null;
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
              cpnDecisionId,
              contactEvidence: r.contactEvidence,
            }
          : {}),
      })
      .returning({ id: t.registrations.id });
    const id = row!.id;

    if (r.kind === "name") await insertName(tx, id, r.name);
    await insertDefinition(tx, id, r.definition);

    const authors = [
      ...r.definitionalAuthors.map((a, position) => authorRow(id, "definitional", position, a)),
      ...(r.kind === "name" && r.name.type === "replacement"
        ? r.name.nominalAuthors.map((a, position) => authorRow(id, "nominal", position, a))
        : []),
    ];
    if (authors.length) await tx.insert(t.registrationAuthors).values(authors);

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

function authorRow(
  registrationId: string,
  role: "definitional" | "nominal",
  position: number,
  a: Author,
) {
  return { registrationId, role, position, ...a };
}

async function insertName(tx: Tx, registrationId: string, n: CladeName) {
  const base = { registrationId, spelling: n.spelling, type: n.type };
  if (n.type === "converted") {
    const p = n.preexisting;
    await tx.insert(t.names).values({
      ...base,
      preexistingSpelling: p.spelling,
      preexistingAuthors: p.authors,
      preexistingPublicationId: await insertPublication(tx, p.publication),
      preexistingCode: p.code,
      preexistingLinks: p.links,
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

async function insertDefinition(tx: Tx, registrationId: string, d: Definition) {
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
    await tx
      .insert(t.specifiers)
      .values(d.specifiers.map((s, position) => specifierRow(registrationId, position, s)));
  }
  for (const [position, p] of d.referencePhylogenies.entries()) {
    await tx.insert(t.referencePhylogenies).values({
      registrationId,
      position,
      publicationId: await insertOptionalPublication(tx, p.publication),
      figure: p.figure,
      url: p.url,
      accession: p.accession,
      specifierNote: p.specifierNote,
    });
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
    edition: orUndefined(row.edition),
    publisher: orUndefined(row.publisher),
    place: orUndefined(row.place),
    pages: orUndefined(row.pages),
    figure: orUndefined(row.figure),
    doi: orUndefined(row.doi),
    url: orUndefined(row.url),
  });
}

function toSpecifier(row: typeof t.specifiers.$inferSelect): Specifier {
  const base = defined({ role: row.role, extant: orUndefined(row.extant), links: row.links });
  switch (row.kind) {
    case "species":
      return defined({
        kind: "species" as const,
        ...base,
        name: row.speciesName ?? "",
        authors: row.speciesAuthors ?? "",
        year: row.speciesYear ?? "",
        code: orUndefined(row.speciesCode),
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
              code: orUndefined(row.typifiedCode),
              typeKind: orUndefined(row.typeKind),
            })
          : undefined,
        repository: orUndefined(row.repository),
        collectionData: orUndefined(row.collectionData),
        description: orUndefined(row.description),
        imageAttachmentId: orUndefined(row.imageAttachmentId),
        justification: orUndefined(row.justification),
      });
    case "apomorphy":
      return defined({
        kind: "apomorphy" as const,
        ...base,
        name: orUndefined(row.apomorphyName),
        description: row.description ?? "",
        requiredAspects: orUndefined(row.requiredAspects),
        imageAttachmentId: orUndefined(row.imageAttachmentId),
      });
  }
}

/** A registration by id or registration number, with everything belonging to it. */
export async function loadRegistration(
  db: Db,
  key: { id: string } | { number: number },
): Promise<Registration | undefined> {
  const reg = await db.query.registrations.findFirst({
    where: "id" in key ? eq(t.registrations.id, key.id) : eq(t.registrations.number, key.number),
  });
  if (!reg) return undefined;
  const id = reg.id;

  const publicationIds = new Set<string>();
  const [name, definition, specifierRows, phylogenyRows, authorRows, events, annotationRows] =
    await Promise.all([
      db.query.names.findFirst({ where: eq(t.names.registrationId, id) }),
      db.query.definitions.findFirst({ where: eq(t.definitions.registrationId, id) }),
      db
        .select()
        .from(t.specifiers)
        .where(eq(t.specifiers.registrationId, id))
        .orderBy(asc(t.specifiers.position)),
      db
        .select()
        .from(t.referencePhylogenies)
        .where(eq(t.referencePhylogenies.registrationId, id))
        .orderBy(asc(t.referencePhylogenies.position)),
      db
        .select()
        .from(t.registrationAuthors)
        .where(eq(t.registrationAuthors.registrationId, id))
        .orderBy(asc(t.registrationAuthors.role), asc(t.registrationAuthors.position)),
      db
        .select()
        .from(t.statusEvents)
        .where(eq(t.statusEvents.registrationId, id))
        .orderBy(asc(t.statusEvents.at)),
      db
        .select()
        .from(t.annotations)
        .where(eq(t.annotations.registrationId, id))
        .orderBy(asc(t.annotations.createdAt)),
    ]);
  if (!definition) throw new Error(`Registration ${id} has no definition`);

  for (const pid of [
    reg.publicationId,
    reg.cpnDecisionId,
    name?.preexistingPublicationId,
    name?.replacedPublicationId,
    ...phylogenyRows.map((p) => p.publicationId),
    ...annotationRows.map((a) => a.sourceId),
  ]) {
    if (pid) publicationIds.add(pid);
  }
  const publications = new Map<string, Publication>();
  for (const pid of publicationIds) {
    const row = await db.query.publications.findFirst({ where: eq(t.publications.id, pid) });
    if (row) publications.set(pid, toPublication(row));
  }
  const pub = (pid: string | null) => (pid ? publications.get(pid) : undefined);

  const toAuthor = (row: typeof t.registrationAuthors.$inferSelect): Author =>
    defined({
      family: row.family,
      given: orUndefined(row.given),
      suffix: orUndefined(row.suffix),
      accountId: orUndefined(row.accountId),
      orcid: orUndefined(row.orcid),
      email: row.email,
      mailingAddress: orUndefined(row.mailingAddress),
      phone: orUndefined(row.phone),
      fax: orUndefined(row.fax),
      homepage: orUndefined(row.homepage),
    });

  const base = defined({
    id,
    number: reg.number === null ? undefined : { value: reg.number, permanent: reg.numberPermanent },
    status: reg.status,
    history: events.map((e) =>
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
      specifiers: specifierRows.map(toSpecifier),
      crownClade:
        definition.crownCladeId || definition.crownCladeNumber !== null
          ? defined({
              id: definition.crownCladeId ?? "",
              number: orUndefined(definition.crownCladeNumber),
            })
          : undefined,
      referencePhylogenies: phylogenyRows.map((p): ReferencePhylogeny =>
        defined({
          publication: pub(p.publicationId),
          figure: orUndefined(p.figure),
          url: orUndefined(p.url),
          accession: orUndefined(p.accession),
          specifierNote: orUndefined(p.specifierNote),
        }),
      ),
      apomorphyStatement: orUndefined(definition.apomorphyStatement),
      extantMeaning: orUndefined(definition.extantMeaning),
    }),
    definitionalAuthors: authorRows.filter((a) => a.role === "definitional").map(toAuthor),
    publication: pub(reg.publicationId),
    authorComments: orUndefined(reg.authorComments),
    annotations: annotationRows.map((a) =>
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
    attachments: [],
  });

  if (reg.kind === "emendation") {
    return defined({
      ...base,
      kind: "emendation" as const,
      emends: { id: reg.emendsId ?? "" },
      emendationType: reg.emendationType ?? "unrestricted",
      cpnDecision: pub(reg.cpnDecisionId),
      contactEvidence: orUndefined(reg.contactEvidence),
    });
  }

  if (!name) throw new Error(`Name registration ${id} has no name`);
  let cladeName: CladeName;
  if (name.type === "converted") {
    cladeName = {
      type: "converted",
      spelling: name.spelling,
      preexisting: defined({
        spelling: name.preexistingSpelling ?? name.spelling,
        authors: name.preexistingAuthors ?? [],
        publication: pub(name.preexistingPublicationId) ?? {
          type: "other",
          authors: [],
          title: "",
        },
        code: orUndefined(name.preexistingCode) as PreexistingName["code"],
        links: name.preexistingLinks ?? [],
      }),
    };
  } else if (name.type === "replacement") {
    cladeName = {
      type: "replacement",
      spelling: name.spelling,
      replaced: defined({
        id: name.replacedId ?? "",
        number: orUndefined(name.replacedNumber),
        spelling: name.replacedSpelling ?? "",
        publication: pub(name.replacedPublicationId) ?? { type: "other", authors: [], title: "" },
      }),
      nominalAuthors: authorRows.filter((a) => a.role === "nominal").map(toAuthor),
    };
  } else {
    cladeName = { type: "new", spelling: name.spelling };
  }
  return { ...base, kind: "name", name: cladeName };
}
