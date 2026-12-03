import type { SnapshotCitation } from "@ispn/regnum-schema";
import { peopleNames } from "@/lib/records";
import { Inline } from "./Inline";

/**
 * A reference, formatted from its fields: "Schulte, J. S., K. de Queiroz & O. Torres-Carvajal
 * (2020). Acrodonta. Pp. 1169–1174 in Phylonyms … (K. de Queiroz, …, eds.). CRC Press, Boca
 * Raton, FL." Falls back to the old site's own formatting when the fields are missing.
 */
export function Citation({ citation }: { citation: SnapshotCitation }) {
  if (!citation.title && !citation.sectionTitle) return <Inline text={citation.summary} />;
  const pages = citation.pages?.replace(/-/g, "–");
  const doi = citation.doi;
  const container = citation.sectionTitle ? citation.title : (citation.journal ?? undefined);
  const title = citation.sectionTitle ?? citation.title;
  const place = [citation.publisher, citation.city].filter(Boolean).join(", ");

  return (
    <>
      {peopleNames(citation.authors)}
      {citation.year && ` (${citation.year})`}. <Inline text={title} />
      {!/[.?!]$/.test(title ?? "") && "."}
      {container && (
        <>
          {" "}
          {citation.sectionTitle && pages ? `Pp. ${pages} in ` : citation.sectionTitle ? "In " : ""}
          <cite>
            <Inline text={container} />
          </cite>
          {citation.editors?.length ? ` (${peopleNames(citation.editors)}, eds.)` : ""}
          {!citation.sectionTitle && citation.volume && ` ${citation.volume}`}
          {!citation.sectionTitle && citation.issue && `(${citation.issue})`}
          {!citation.sectionTitle && pages && `: ${pages}`}.
        </>
      )}
      {citation.edition && ` ${ordinal(citation.edition)} edition.`}
      {!container && citation.volume && ` Vol. ${citation.volume}.`}
      {!container && pages && ` Pp. ${pages}.`}
      {place && ` ${place}.`}
      {doi && (
        <>
          {" "}
          <a href={`https://doi.org/${doi}`}>doi:{doi}</a>
        </>
      )}
      {!doi && citation.url && (
        <>
          {" "}
          <a href={citation.url}>{citation.url}</a>
        </>
      )}
    </>
  );
}

/** "10" → "10th"; anything else as it is. */
function ordinal(edition: string): string {
  if (!/^\d+$/.test(edition)) return edition;
  const n = Number(edition);
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}
