/**
 * Species names are always italic, so the form shows and takes them without Markdown's
 * underscores, and stores them wrapped in underscores, as the imported records are:
 * "Homo sapiens" ↔ "_Homo sapiens_".
 */

/** A stored species name as the submitter sees it: "_Homo sapiens_" → "Homo sapiens". */
export const speciesShown = (stored: string): string => stored.replace(/_/g, "");

/** What the submitter typed, as stored, keeping spaces while they type: "Homo " → "_Homo _". */
export const speciesTyped = (typed: string): string =>
  typed.trim() ? `_${typed.replace(/_/g, "")}_` : "";

/** A stored species name tidied for saving: "_ Homo  sapiens _" → "_Homo sapiens_". */
export function speciesSaved(stored: string): string {
  const name = speciesShown(stored).trim().replace(/\s+/g, " ");
  return name ? `_${name}_` : "";
}
