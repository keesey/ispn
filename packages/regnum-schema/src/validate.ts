import {
  IsoDate,
  Registration,
  type CladeName,
  type Definition,
  type NameRegistration,
  type Publication,
  type Specifier,
  type TaxonomicRecord,
} from "./model.ts";

/**
 * Checks of a registration against the PhyloCode. Each issue cites the provision it comes from.
 * "error": the Code requires it (an Article, or a mandatory field of Appendix A). "warning": a
 * Recommendation, or something a reviewer should look at.
 *
 * These check form, not substance: whether a definition's specifiers suit its type, not whether
 * the clade is real. Duplicate spellings and definitions (App. A: "the author will be warned")
 * need the database and are checked there.
 */
export interface Issue {
  severity: "error" | "warning";
  /** Where in the registration, e.g. "definition.specifiers[2]". */
  path: string;
  message: string;
  /** E.g. "Art. 17.1". */
  provision: string;
}

/**
 * Art. 17.1: one word, an initial capital, more than one letter, Latin letters only, lowercase
 * apart from the initial capital (and the capital after a hyphen); a hyphen only in the forms the
 * Code allows (Pan-, Apo-, and those of Recs. 10D and 10F).
 */
export function checkSpelling(spelling: string, path = "name.spelling"): Issue[] {
  const issues: Issue[] = [];
  const error = (message: string) =>
    issues.push({ severity: "error", path, message, provision: "Art. 17.1" });
  if (/\s/.test(spelling)) error("A clade name must be a single word.");
  if (!/^[A-Z]/.test(spelling)) error("A clade name must begin with a capital letter.");
  if (spelling.replace(/-/g, "").length < 2) error("A clade name must have more than one letter.");
  if (/[^A-Za-z-]/.test(spelling.replace(/\s/g, ""))) {
    error(
      "A clade name may contain only letters of the Latin alphabet as used in English: no other letters, ligatures, numerals, apostrophes or diacritics.",
    );
  }
  const parts = spelling.split("-");
  if (parts.some((part) => /[A-Z]/.test(part.slice(1)))) {
    error(
      "Apart from the initial capital (and the capital after a hyphen), the letters of a clade name must be lowercase.",
    );
  }
  if (parts.length > 2) error("A clade name may contain at most one hyphen.");
  if (parts.length === 2) {
    if (!/^[A-Z]/.test(parts[1] ?? "")) {
      error("After a hyphen, the base name keeps its initial capital, e.g. Pan-Aves (Art. 10.3).");
    }
    if (!["Pan", "Apo"].includes(parts[0] ?? "")) {
      issues.push({
        severity: "warning",
        path,
        message:
          "A hyphen is allowed only in panclade names (Pan-), some apomorphy-based names (Apo-), and the forms of Recs. 10D and 10F (e.g. a subgenus name or a prefix such as Phyto-). Check that this name is one of them.",
        provision: "Art. 17.1",
      });
    }
  }
  return issues;
}

function checkName(name: CladeName, definition: Definition): Issue[] {
  const issues = [
    ...checkSpelling(name.spelling),
    ...(name.type === "converted"
      ? checkTaxonomicRecords(name.preexisting.taxonomicRecords, "name.preexisting")
      : []),
  ];
  const isPan = name.spelling.startsWith("Pan-");
  if (isPan && name.type === "new" && definition.type !== "crown-based-total-clade") {
    issues.push({
      severity: "error",
      path: "definition.type",
      message:
        "A new panclade name (Pan-) may only designate a total clade, defined by reference to its crown clade.",
      provision: "Arts. 10.3, 10.5",
    });
  }
  if (isPan && definition.qualifyingClause?.trim()) {
    issues.push({
      severity: "error",
      path: "definition.qualifyingClause",
      message:
        "The definition of a panclade name (Pan-) takes one of the forms of Art. 10.5, which have no qualifying clause.",
      provision: "Art. 10.5",
    });
  }
  if (name.type === "converted") {
    const p = name.preexisting;
    if (!p.code) {
      issues.push(
        required("name.preexisting.code", "the code governing the preexisting name", "App. A"),
      );
    }
    if (!p.authors.length) {
      issues.push(
        required(
          "name.preexisting.authors",
          "the author of the preexisting name",
          "App. A, Art. 9.15",
        ),
      );
    }
    if (p.parenthetical && !p.parenthetical.authors.length) {
      issues.push(
        required("name.preexisting.parenthetical", "the parenthetical author", "ICNafp Art. 49.1"),
      );
    }
    if (!p.publication.title || !p.publication.date) {
      issues.push(
        required(
          "name.preexisting.publication",
          "the original publication of the preexisting name, including year",
          "App. A, Art. 9.15",
        ),
      );
    }
  }
  if (name.type === "replacement" && name.replaced.number === undefined) {
    issues.push({
      severity: "error",
      path: "name.replaced",
      message: "A replacement name must cite the registration number of the replaced name.",
      provision: "Art. 13.7",
    });
  }
  return issues;
}

function required(path: string, what: string, provision: string): Issue {
  return { severity: "error", path, message: `Required: ${what}.`, provision };
}

/** Each record in a taxonomic database needs its identifier. */
function checkTaxonomicRecords(records: TaxonomicRecord[] | undefined, path: string): Issue[] {
  return (records ?? []).flatMap((r, i) =>
    r.id.trim()
      ? []
      : [
          required(
            `${path}.taxonomicRecords[${i}].id`,
            `the identifier of the ${r.database} record`,
            "Schema",
          ),
        ],
  );
}

function checkSpecifier(s: Specifier, i: number): Issue[] {
  const path = `definition.specifiers[${i}]`;
  const issues: Issue[] = [];
  const need = (value: unknown, what: string, provision: string) => {
    if (!value) issues.push(required(path, what, provision));
  };
  switch (s.kind) {
    case "species":
      need(s.name, "the species name", "App. A");
      need(s.authors, "the author of the species name", "Art. 11.3");
      need(s.year, "the publication year of the species name", "Art. 11.3");
      need(s.code, "the code governing the species name", "App. A");
      issues.push(...checkTaxonomicRecords(s.taxonomicRecords, path));
      break;
    case "specimen":
      if (s.typifies) {
        // A type specimen is identified through the name it typifies (Art. 11.5).
        need(s.typifies.name, "the species name the specimen typifies", "Art. 11.5");
        need(s.typifies.authors, "the author of the typified species name", "Art. 11.5");
        need(s.typifies.year, "the publication year of the typified species name", "Art. 11.5");
        need(s.typifies.code, "the code governing the typified name", "App. A");
      } else {
        // Any other specimen: where it is, and what it looks like (Art. 11.8, App. A).
        need(s.repository, "the institution or collection holding the specimen", "Art. 11.8");
        need(
          s.collectionData,
          "the collection number or other data identifying the specimen",
          "Art. 11.8",
        );
        need(s.description, "a description of the specimen", "App. A");
      }
      break;
    case "apomorphy":
      need(s.description, "a description of the apomorphy", "App. A");
      if (s.role !== "internal") {
        issues.push({
          severity: "error",
          path,
          message: "An apomorphy specifier is always internal.",
          provision: "Art. 11.2",
        });
      }
      break;
  }
  return issues;
}

/** Whether the specifiers suit the definition type (Arts. 9.5–9.10, 10.5, 11.1, 11.2). */
function checkDefinition(d: Definition): Issue[] {
  const issues: Issue[] = d.specifiers.flatMap(checkSpecifier);
  const error = (path: string, message: string, provision: string) =>
    issues.push({ severity: "error", path, message, provision });

  if (!d.text.trim())
    error("definition.text", "Required: the phylogenetic definition.", "Art. 9.3, App. A");
  if (d.type === "ad-hoc" && !d.typeDescription) {
    error("definition.typeDescription", "Describe the kind of ad hoc definition.", "Art. 9.4");
  }

  const internal = d.specifiers.filter((s) => s.role === "internal");
  const external = d.specifiers.filter((s) => s.role === "external");
  const apomorphies = d.specifiers.filter((s) => s.kind === "apomorphy");
  const organisms = internal.filter((s) => s.kind !== "apomorphy");
  const extinct = /^extinct\.?$/i.test(d.qualifyingClause?.trim() ?? "");

  switch (d.type) {
    case "minimum-clade":
    case "minimum-crown-clade":
      // One extant internal specifier is enough for a crown clade: "min crown ∇ (A)" (Note 9.9.2).
      if (internal.length < (d.type === "minimum-crown-clade" ? 1 : 2)) {
        error(
          "definition.specifiers",
          d.type === "minimum-crown-clade"
            ? "A minimum-crown-clade definition needs at least one internal specifier."
            : "A minimum-clade definition needs at least two internal specifiers.",
          d.type === "minimum-crown-clade" ? "Art. 9.9, Note 9.9.2" : "Art. 9.5",
        );
      }
      if (apomorphies.length) {
        error(
          "definition.specifiers",
          "Specifiers of a minimum-clade definition are species or specimens.",
          "Art. 11.1",
        );
      }
      break;
    case "maximum-clade":
    case "maximum-crown-clade":
    case "maximum-total-clade":
      // The largest crown clade containing A, with nothing excluded, is the crown clade of all
      // extant life: _Biota_ (298), "the largest crown clade containing _Homo sapiens_".
      if (d.type === "maximum-crown-clade" && internal.length && !external.length) {
        issues.push({
          severity: "warning",
          path: "definition.specifiers",
          message:
            "A maximum-crown-clade definition without external specifiers names the crown clade of all extant life.",
          provision: "Arts. 9.9, 11.2",
        });
      } else if (
        !internal.length ||
        // "Extinct" as the qualifying clause of a maximum-clade definition excludes every extant
        // organism, in place of a named external specifier: "the largest extinct clade containing
        // A" (e.g. Meiolaniformes, 445). Crown and total clades can't be extinct.
        (!external.length && !(d.type === "maximum-clade" && extinct))
      ) {
        error(
          "definition.specifiers",
          "A maximum-clade definition needs at least one internal and one external specifier.",
          "Art. 9.6",
        );
      }
      if (apomorphies.length) {
        error(
          "definition.specifiers",
          "Specifiers of a maximum-clade definition are species or specimens.",
          "Art. 11.1",
        );
      }
      break;
    case "apomorphy-based":
    case "apomorphy-modified-crown-clade":
      if (apomorphies.length !== 1 || !organisms.length) {
        error(
          "definition.specifiers",
          "An apomorphy-based definition needs one apomorphy and at least one internal species or specimen.",
          "Arts. 9.7, 11.1",
        );
      }
      break;
    case "crown-based-total-clade":
      if (!d.crownClade) {
        error(
          "definition.crownClade",
          "A crown-based total-clade definition must refer to the registered name of the crown clade.",
          "Arts. 10.4, 10.5",
        );
      }
      break;
  }

  // A crown clade has extant members by definition, and a total clade contains a crown clade.
  if (extinct && (d.type.includes("crown") || d.type.includes("total"))) {
    error(
      "definition.qualifyingClause",
      "A crown or total clade includes extant organisms, so it cannot be extinct.",
      "Arts. 9.9, 9.10",
    );
  }

  if (d.type.includes("crown") && d.type !== "crown-based-total-clade") {
    d.specifiers.forEach((s, i) => {
      if (
        s.role === "internal" &&
        s.kind !== "apomorphy" &&
        s.extant === false &&
        !d.extantMeaning
      ) {
        issues.push({
          severity: "warning",
          path: `definition.specifiers[${i}]`,
          message:
            "An internal specifier of a crown-clade definition that is not extant is allowed only under the conditions of Art. 9.11.",
          provision: "Art. 9.11",
        });
      }
    });
  }

  if (!d.referencePhylogenies.length && !d.apomorphyStatement?.trim()) {
    error(
      "definition.referencePhylogenies",
      "Cite a reference phylogeny, or state the distribution of apomorphies supporting the clade.",
      "Art. 9.13, App. A",
    );
  }
  d.referencePhylogenies.forEach((p, i) => {
    const path = `definition.referencePhylogenies[${i}]`;
    const need = (value: string, field: string, what: string) => {
      if (!value.trim()) issues.push(required(`${path}.${field}`, what, "App. A"));
    };
    switch (p.kind) {
      case "publication":
        need(p.publication.title, "publication", "the bibliographic reference");
        break;
      case "url":
        need(p.url, "url", "the reference phylogeny's URL");
        break;
      case "accession":
        need(p.accession, "accession", "the accession number");
        need(p.repository, "repository", "the repository's name");
        need(p.repositoryUrl, "repositoryUrl", "the repository's URL");
        break;
    }
  });
  return issues;
}

/** Every publication a registration cites, with where it is. */
function publicationsOf(r: Registration): [string, Publication][] {
  const found: [string, Publication | undefined][] = [["publication", r.publication]];
  if (r.kind === "name") {
    if (r.name.type === "converted") {
      found.push(["name.preexisting.publication", r.name.preexisting.publication]);
    }
    if (r.name.type === "replacement") {
      found.push(["name.replaced.publication", r.name.replaced.publication]);
    }
    found.push(["name.conservation.decision", r.name.conservation?.decision]);
  }
  r.definition.referencePhylogenies.forEach((p, i) => {
    if (p.kind === "publication") {
      found.push([`definition.referencePhylogenies[${i}].publication`, p.publication]);
    }
  });
  r.annotations.forEach((a, i) => found.push([`annotations[${i}].source`, a.source]));
  return found.filter((entry): entry is [string, Publication] => !!entry[1]);
}

/**
 * The formats of a publication's date and disambiguating letter. The model leaves them as text, so a draft
 * with a mistyped one still saves; it can't be submitted until it is corrected.
 */
function checkPublicationFormats(r: Registration): Issue[] {
  const issues: Issue[] = [];
  for (const [path, p] of publicationsOf(r)) {
    if (p.date !== undefined && !IsoDate.safeParse(p.date).success) {
      issues.push({
        severity: "error",
        path: `${path}.date`,
        message:
          "Write the date as a year (2020), a year and month (2020-04), or a full date (2020-04-29).",
        provision: "Schema",
      });
    }
    if (p.yearSuffix !== undefined && !/^[a-z]$/.test(p.yearSuffix)) {
      issues.push({
        severity: "error",
        path: `${path}.yearSuffix`,
        message: 'The disambiguating letter is a single lowercase letter, as the "b" of "1825b".',
        provision: "Schema",
      });
    }
  }
  return issues;
}

/**
 * Whether a web address can be linked: http or https only, so a stored address can't put a
 * javascript: or data: URL into a page. Pages check it before linking; validateRegistration
 * reports any other address.
 */
export function isWebUrl(url: string): boolean {
  return /^https?:\/\/\S+$/i.test(url.trim());
}

/** Fields holding web addresses, wherever they appear in a registration. */
const URL_FIELDS = new Set(["url", "homepage", "repositoryUrl"]);

/** Web addresses that aren't http or https; blank ones are left to the other checks. */
function checkUrls(value: unknown, path: string, issues: Issue[]): Issue[] {
  if (Array.isArray(value)) {
    value.forEach((item, i) => checkUrls(item, `${path}[${i}]`, issues));
  } else if (value && typeof value === "object") {
    for (const [key, field] of Object.entries(value)) {
      const at = path ? `${path}.${key}` : key;
      if (URL_FIELDS.has(key) && typeof field === "string") {
        if (field.trim() && !isWebUrl(field)) {
          issues.push({
            severity: "error",
            path: at,
            message: "Give the web address in full, starting with https:// or http://.",
            provision: "Schema",
          });
        }
      } else {
        checkUrls(field, at, issues);
      }
    }
  }
  return issues;
}

/**
 * What a publication still lacks to be cited directly and unambiguously (Art. 9.16): its authors,
 * year, title, and where it appeared. Empty when it is filled out, as it must be before a
 * registration's publication is confirmed (Art. 8.1).
 */
export function missingFromPublication(p: Publication | undefined): string[] {
  if (!p) return ["the publication"];
  const missing: string[] = [];
  if (!p.authors.some((a) => a.family.trim())) missing.push("authors");
  if (!p.date?.trim() || !IsoDate.safeParse(p.date).success) missing.push("year");
  if (!p.title.trim()) missing.push("title");
  if (p.type === "article" && !p.journal?.trim()) missing.push("journal");
  if (p.type === "chapter" && !p.bookTitle?.trim()) missing.push("book title");
  if (p.type === "book" && !p.publisher?.trim()) missing.push("publisher");
  if (p.type === "thesis" && !p.publisher?.trim()) missing.push("institution");
  return missing;
}

/**
 * What validateRegistration can't check without the database, given the crown clade a
 * crown-based total-clade definition cites, looked up by its number (`name` undefined if no
 * registered name has it): that it is a registered name (Arts. 10.4, 10.5), and that a Pan- name
 * is formed from it (Art. 10.3). Nothing for other definitions, or without a number.
 */
export function checkCrownClade(
  r: Pick<NameRegistration, "name" | "definition">,
  crown: { number: number; name?: string } | undefined,
): Issue[] {
  if (r.definition.type !== "crown-based-total-clade" || !crown) return [];
  const issue = (message: string, provision: string): Issue => ({
    severity: "error",
    path: "definition.crownClade",
    message,
    provision,
  });
  if (!crown.name) {
    return [issue(`No registered name has the number ${crown.number}.`, "Arts. 10.4, 10.5")];
  }
  const spelling = r.name.spelling;
  if (spelling.startsWith("Pan-") && spelling.slice(4) !== crown.name) {
    return [
      issue(
        `A panclade name is formed from the name of its crown clade: the crown clade registered as ${crown.number} is ${crown.name}, so the name should be Pan-${crown.name}.`,
        "Art. 10.3",
      ),
    ];
  }
  return [];
}

/** All issues with a registration, in the order of the form. */
export function validateRegistration(r: Registration): Issue[] {
  const issues: Issue[] = [];
  if (r.kind === "name") issues.push(...checkName(r.name, r.definition));
  issues.push(...checkDefinition(r.definition));
  if (!r.definitionalAuthors.length) {
    issues.push(required("definitionalAuthors", "at least one author", "App. A"));
  }
  r.definitionalAuthors.forEach((a, i) => {
    if (!a.family)
      issues.push(required(`definitionalAuthors[${i}]`, "the author's name", "App. A"));
    if (!a.email)
      issues.push(
        required(`definitionalAuthors[${i}].email`, "the author's email address", "App. A"),
      );
  });
  issues.push(...checkPublicationFormats(r));
  issues.push(...checkUrls(r, "", []));
  // The emendation's publication carries what supports it: the CPN's approval of a restricted
  // emendation, or evidence that the original authors were contacted (Arts. 15.8–15.14).
  if (r.kind === "emendation" && !r.publication) {
    issues.push(required("publication", "the publication of the emendation", "Arts. 15.8, 15.9"));
  }
  if (r.status === "published") {
    if (!r.publication) {
      issues.push(required("publication", "the full reference to the publication", "Art. 8.1"));
    }
    if (!r.number?.permanent) {
      issues.push({
        severity: "error",
        path: "number",
        message: "A published registration has a permanent registration number.",
        provision: "Art. 8.1",
      });
    }
  }
  return issues;
}

/**
 * Checks data from outside (a form, an API request): first its shape against the schema, then the
 * Code's rules. Shape and format problems come back as errors with provision "Schema".
 */
export function checkRegistration(input: unknown): {
  registration?: Registration;
  issues: Issue[];
} {
  const parsed = Registration.safeParse(input);
  if (!parsed.success) {
    return {
      issues: parsed.error.issues.map((issue) => ({
        severity: "error",
        path: issue.path
          .map((p) => (typeof p === "number" ? `[${p}]` : `.${String(p)}`))
          .join("")
          .replace(/^\./, ""),
        message: issue.message,
        provision: "Schema",
      })),
    };
  }
  return { registration: parsed.data, issues: validateRegistration(parsed.data) };
}
