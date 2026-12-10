import type { Definition, Specifier } from "@ispn/regnum-schema";

/**
 * The abbreviated form of a definition (Note 9.4.1, Rec. 9.4A), from its type and specifiers, in
 * the forms of Arts. 9.5–9.10 and Note 9.5.1: "min ∇ (A & B)", "max ∇ (A ~ Z)", "∇ apo M [A]",
 * "min crown ∇ (A & B)" or "min crown ∇ (A)" (Note 9.9.2), "max crown ∇ (A ~ Y & Z)",
 * "crown ∇ apo M [A]", "max total ∇ (A ~ Z)", "total ∇ of X" or "total ∇ of max crown ∇ (A ~ Z)".
 * A qualifying clause excluding species follows in the form of Art. 11.12, Ex. 1 (Note 11.12.1):
 * "min ∇ (A & B) | ~ (Y ∨ Z)"; other qualifying clauses aren't abbreviated. Excluded species in a
 * definition whose specifiers are normally internal follow the rest, as in a maximum-clade
 * definition: "min ∇ (A & B ~ Z)". A maximum-clade definition whose qualifying clause is "extinct"
 * cites "extant" as an external specifier: "max ∇ (A ~ extant)", or "max ∇ (A ~ Z & extant)";
 * minimum-clade, directly-specified-ancestor and apomorphy-based definitions exclude "extant" in
 * the form of Art. 11.12, Ex. 1: "min ∇ (A & B) | ~ (extant)", "∇ apo M [A] | ~ (extant)".
 *
 * Specifiers are cited as in published protologues and on the record pages: a species name with
 * its authority, "_Apteryx australis_ Shaw 1813", in parentheses when it is not the original
 * combination.
 *
 * Undefined until it can be generated: while the definition lacks a specifier its form needs, or
 * one isn't filled in, or (for a crown-based total clade) the crown clade's name isn't known. And
 * for an ad hoc definition ("Other"), whose abbreviated form its authors write.
 *
 * Without `authorities`, species are cited by name alone: "min ∇ (_Apteryx australis_ & …)".
 */
export function abbreviate(
  d: Definition,
  crownName?: string,
  { authorities = true }: { authorities?: boolean } = {},
): string | undefined {
  const cited1 = (s: Specifier) => citedSpecifier(s, authorities);
  // The species a qualifying clause excludes, cited after the rest, whatever their recorded role.
  const excluded = excludedByClause(d);
  const rest = d.specifiers.filter((s) => !excluded.includes(s));
  const internal = rest.filter((s) => s.role === "internal" && s.kind !== "apomorphy");
  const external = rest.filter((s) => s.role === "external" && s.kind !== "apomorphy");
  const apomorphy = rest.find((s) => s.kind === "apomorphy");

  // Each list as cited, or undefined if it has fewer than `minimum` or any isn't filled in.
  const cite = (list: Specifier[], minimum: number, joiner: string) => {
    const cited = list.map(cited1);
    return cited.length >= minimum && cited.every(Boolean) ? cited.join(joiner) : undefined;
  };
  const a = cite(internal, 1, " & ");
  const ab = cite(internal, 2, " & ");
  // External specifiers are joined by "&" (Arts. 9.6, 9.9, 9.10: "Y & X & W"); "∨" is for the
  // species a qualifying clause excludes.
  const z = cite(external, 1, " & ");
  const m = apomorphy && cited1(apomorphy);
  const all = (...parts: (string | undefined)[]) => parts.every(Boolean);
  // Definitions whose specifiers are normally all internal may exclude some too (Art. 11.2), as
  // a maximum-clade definition does: "min ∇ (A & B ~ Z)". The Code gives no abbreviation for this.
  const but = external.length ? z && ` ~ ${z}` : "";

  const form = ((): string | undefined => {
    switch (d.type) {
      case "minimum-clade":
        return all(ab) && but !== undefined ? `min ∇ (${ab}${but})` : undefined;
      case "directly-specified-ancestor":
        return all(a) && but !== undefined ? `min ∇ (${a}${but})` : undefined;
      case "maximum-clade": {
        // "Extinct" excludes every extant organism, cited as an external specifier (RegNum's
        // convention; the Code gives none): "max ∇ (A ~ extant)".
        if (!isExtinctClause(d)) return all(a, z) ? `max ∇ (${a} ~ ${z})` : undefined;
        const outside = external.length ? z && `${z} & extant` : "extant";
        return all(a, outside) ? `max ∇ (${a} ~ ${outside})` : undefined;
      }
      case "apomorphy-based":
        return all(m, a) && but !== undefined ? `∇ apo ${m} [${a}${but}]` : undefined;
      case "minimum-crown-clade":
        // One internal specifier will do: "min crown ∇ (A)" (Note 9.9.2).
        return all(a) && but !== undefined ? `min crown ∇ (${a}${but})` : undefined;
      case "maximum-crown-clade":
        // With nothing excluded, the crown clade of all extant life: "max crown ∇ (A)" (Biota).
        if (all(a) && !external.length) return `max crown ∇ (${a})`;
        return all(a, z) ? `max crown ∇ (${a} ~ ${z})` : undefined;
      case "apomorphy-modified-crown-clade":
        return all(m, a) && but !== undefined ? `crown ∇ apo ${m} [${a}${but}]` : undefined;
      case "maximum-total-clade":
        return all(a, z) ? `max total ∇ (${a} ~ ${z})` : undefined;
      case "crown-based-total-clade":
        if (crownName) return `total ∇ of _${crownName}_`;
        // "The total clade of the largest crown clade containing A but not Z" (Art. 9.10).
        return all(a, z) ? `total ∇ of max crown ∇ (${a} ~ ${z})` : undefined;
      case "ad-hoc":
        return undefined;
    }
  })();
  // "Extinct", as the clause excluding species (RegNum's convention; the Code gives none):
  // "min ∇ (A & B) | ~ (extant)". Maximum clades cite it as a specifier instead, and crown and
  // total clades can't be extinct.
  if (form && EXCLUDES_EXTANT.has(d.type) && isExtinctClause(d)) return `${form} | ~ (extant)`;
  if (!form || !excluded.length) return form;
  const clause = cite(excluded, 1, " ∨ ");
  return clause && `${form} | ~ (${clause})`;
}

/** Definition types whose "extinct" clause is abbreviated "| ~ (extant)". */
const EXCLUDES_EXTANT = new Set<Definition["type"]>([
  "minimum-clade",
  "directly-specified-ancestor",
  "apomorphy-based",
]);

/** Whether the qualifying clause is just "extinct", excluding every extant organism. */
function isExtinctClause(d: Definition): boolean {
  return /^extinct\.?$/i.test(d.qualifyingClause?.trim() ?? "");
}

/**
 * The species specifiers a qualifying clause excludes, "provided that it does not include Y or Z"
 * (Art. 11.12, Ex. 1): those it names, if it is worded as an exclusion.
 */
function excludedByClause(d: Definition): Specifier[] {
  const plain = (text: string) => text.replace(/_/g, "").replace(/\s+/g, " ").trim();
  const clause = plain(d.qualifyingClause ?? "");
  if (!/\bnot\s+include\b/i.test(clause)) return [];
  return d.specifiers.filter((s) => s.kind === "species" && clause.includes(plain(s.name)));
}

/** A species name with its authority, if wanted: "_Agama agama_ (Linnaeus 1758)". */
function speciesName(
  s: { name: string; authors: string; year: string; parenthetical?: boolean },
  authorities: boolean,
) {
  if (!s.name.trim()) return "";
  if (!authorities) return s.name.trim();
  const cited = [s.authors.trim(), s.year.trim()].filter(Boolean).join(" ");
  const authority = s.parenthetical && cited ? `(${cited})` : cited;
  return [s.name.trim(), authority].filter(Boolean).join(" ");
}

/** One specifier as cited in the abbreviated form, or "" while it isn't filled in. */
function citedSpecifier(s: Specifier, authorities: boolean): string {
  switch (s.kind) {
    case "species":
      return speciesName(s, authorities);
    case "specimen": {
      if (s.typifies) {
        const name = speciesName(s.typifies, authorities);
        return name && `${s.typifies.typeKind?.trim() || "type specimen"} of ${name}`;
      }
      return [s.repository, s.collectionData].filter((part) => part?.trim()).join(" ");
    }
    case "apomorphy":
      return (s.name || s.description).trim();
  }
}
