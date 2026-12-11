import { isWebUrl, type Publication } from "@ispn/regnum-schema";
import { css } from "@ispn/ui/css";
import { peopleNames, yearOf } from "@/lib/records";
import { Inline } from "./Inline";

/** A whole work's title, in italics; a species name in it is set in roman, as in italic text. */
const work = css({ fontStyle: "italic", "& em": { fontStyle: "normal" } });

/**
 * A reference, formatted from its fields: "Schulte, J. S., K. de Queiroz & O. Torres-Carvajal
 * (2020). Acrodonta. Pp. 1169–1174 in Phylonyms … (K. de Queiroz, …, eds.). CRC Press, Boca
 * Raton, FL." Then a book's ISBN ("ISBN 978-…") or a journal's ISSN ("ISSN 0001-3765"), then its
 * DOI or URL. A reference imported only as text (no authors, type "other") is shown as it is.
 */
export function Citation({ publication: p }: { publication: Publication }) {
  const link = p.doi ? (
    <>
      {" "}
      <a href={`https://doi.org/${p.doi}`}>doi:{p.doi}</a>
    </>
  ) : p.url ? (
    <> {isWebUrl(p.url) ? <a href={p.url}>{p.url}</a> : p.url}</>
  ) : null;

  if (p.type === "other" && !p.authors.length) {
    // The old site's preformatted text; it may already include its DOI.
    return (
      <>
        <Inline text={p.title} />
        {p.doi && !p.title.includes(p.doi) && link}
      </>
    );
  }

  const chapter = p.type === "chapter";
  const pages = p.pages?.replace(/-/g, "–");
  const container = chapter ? p.bookTitle : p.journal;
  const year = yearOf(p);
  // "Schulte, J. S. … (2020)", whatever of it is known.
  const lead = [peopleNames(p.authors), year && `(${year})`].filter(Boolean).join(" ");
  const place = [p.publisher, p.place].filter(Boolean).join(", ");
  // A chapter's book editors, then the series' editors, which books have too (the model has no
  // series title): "(A. Smith, ed.; B. Jones, series ed.)".
  const seriesEditors =
    (p.type === "book" || chapter) && p.seriesEditors?.length
      ? `${peopleNames(p.seriesEditors)}, ${p.seriesEditors.length === 1 ? "series ed." : "series eds."}`
      : undefined;
  const bookEditors =
    chapter && p.editors?.length
      ? `${peopleNames(p.editors)}, ${p.editors.length === 1 ? "ed." : "eds."}`
      : undefined;
  const editors = [bookEditors, seriesEditors].filter(Boolean).join("; ");

  return (
    <>
      {lead && `${lead}.`}
      {p.title && (
        <>
          {lead && " "}
          {/* A book is a whole work: its title in italics, like a journal's. */}
          {p.type === "book" ? (
            <>
              <cite className={work}>
                <Inline text={p.title} />
              </cite>
              {editors && ` (${editors})`}
            </>
          ) : (
            <Inline text={p.title} />
          )}
          {/* The editors after a book's title end it, whatever its own last character. */}
          {(p.type === "book" && editors) || !/[.?!]$/.test(p.title) ? "." : ""}
        </>
      )}
      {container && (
        <>
          {(lead || p.title) && " "}
          {chapter && pages ? `Pp. ${pages} in ` : chapter ? "In " : ""}
          <cite className={work}>
            <Inline text={container} />
          </cite>
          {chapter ? editors && ` (${editors})` : ""}
          {/* A journal's volume in bold: "Biology Letters 6: 216–218". */}
          {!chapter && p.volume && (
            <>
              {" "}
              <b>{p.volume}</b>
            </>
          )}
          {!chapter && p.issue && `(${p.issue})`}
          {!chapter && pages && `: ${pages}`}.
        </>
      )}
      {p.edition && ` ${ordinal(p.edition)} edition.`}
      {!container && p.volume && ` Vol. ${p.volume}.`}
      {!container && pages && ` Pp. ${pages}.`}
      {place && ` ${place}.`}
      {p.isbn && ` ISBN ${p.isbn}.`}
      {p.issn && ` ISSN ${p.issn}.`}
      {link}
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
