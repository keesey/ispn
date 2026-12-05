import type { Definition, Specifier } from "@ispn/regnum-schema";

/**
 * The abbreviated form of a definition (Note 9.4.1, Rec. 9.4A), from its type and specifiers, in
 * the forms of Arts. 9.5–9.10 and Note 9.5.1: "min ∇ (A & B)", "max ∇ (A ~ Z)", "∇ apo M [A]",
 * "min crown ∇ (A & B)", "max crown ∇ (A ~ Z)", "crown ∇ apo M [A]", "max total ∇ (A ~ Z)",
 * "total ∇ of X".
 *
 * Specifiers are cited as in published protologues and on the record pages: a species name with
 * its authority, "_Apteryx australis_ Shaw 1813", in parentheses when it is not the original
 * combination.
 *
 * Undefined until it can be generated: while the definition lacks a specifier its form needs, or
 * one isn't filled in, or (for a crown-based total clade) the crown clade's name isn't known. And
 * for an ad hoc definition ("Other"), whose abbreviated form its authors write.
 */
export function abbreviate(d: Definition, crownName?: string): string | undefined {
  const internal = d.specifiers.filter((s) => s.role === "internal" && s.kind !== "apomorphy");
  const external = d.specifiers.filter((s) => s.role === "external" && s.kind !== "apomorphy");
  const apomorphy = d.specifiers.find((s) => s.kind === "apomorphy");

  // Each list as cited, or undefined if it has fewer than `minimum` or any isn't filled in.
  const cite = (list: Specifier[], minimum: number, joiner: string) => {
    const cited = list.map(cited1);
    return cited.length >= minimum && cited.every(Boolean) ? cited.join(joiner) : undefined;
  };
  const a = cite(internal, 1, " & ");
  const ab = cite(internal, 2, " & ");
  const z = cite(external, 1, " ∨ ");
  const m = apomorphy && cited1(apomorphy);
  const all = (...parts: (string | undefined)[]) => parts.every(Boolean);

  switch (d.type) {
    case "minimum-clade":
      return all(ab) ? `min ∇ (${ab})` : undefined;
    case "directly-specified-ancestor":
      return all(a) ? `min ∇ (${a})` : undefined;
    case "maximum-clade":
      return all(a, z) ? `max ∇ (${a} ~ ${z})` : undefined;
    case "apomorphy-based":
      return all(m, a) ? `∇ apo ${m} [${a}]` : undefined;
    case "minimum-crown-clade":
      return all(ab) ? `min crown ∇ (${ab})` : undefined;
    case "maximum-crown-clade":
      return all(a, z) ? `max crown ∇ (${a} ~ ${z})` : undefined;
    case "apomorphy-modified-crown-clade":
      return all(m, a) ? `crown ∇ apo ${m} [${a}]` : undefined;
    case "maximum-total-clade":
      return all(a, z) ? `max total ∇ (${a} ~ ${z})` : undefined;
    case "crown-based-total-clade":
      return crownName ? `total ∇ of _${crownName}_` : undefined;
    case "ad-hoc":
      return undefined;
  }
}

/** A species name with its authority: "_Agama agama_ (Linnaeus 1758)". */
function speciesName(s: { name: string; authors: string; year: string; parenthetical?: boolean }) {
  if (!s.name.trim()) return "";
  const cited = [s.authors.trim(), s.year.trim()].filter(Boolean).join(" ");
  const authority = s.parenthetical && cited ? `(${cited})` : cited;
  return [s.name.trim(), authority].filter(Boolean).join(" ");
}

/** One specifier as cited in the abbreviated form, or "" while it isn't filled in. */
function cited1(s: Specifier): string {
  switch (s.kind) {
    case "species":
      return speciesName(s);
    case "specimen": {
      if (s.typifies) {
        const name = speciesName(s.typifies);
        return name && `${s.typifies.typeKind?.trim() || "type specimen"} of ${name}`;
      }
      return [s.repository, s.collectionData].filter((part) => part?.trim()).join(" ");
    }
    case "apomorphy":
      return (s.name || s.description).trim();
  }
}
