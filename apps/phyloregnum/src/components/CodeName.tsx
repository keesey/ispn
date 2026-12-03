/**
 * The rank-based codes of nomenclature that govern species names and preexisting names, linked to
 * their current texts. The old site still records the botanical code as ICBN, its name until
 * 2011; names it governed now fall under the ICNafp, so it is shown and linked as that.
 */
const CODES: Record<string, { abbreviation: string; name: string; url?: string }> = {
  ICZN: {
    abbreviation: "ICZN",
    name: "International Code of Zoological Nomenclature",
    url: "https://www.iczn.org/the-code",
  },
  ICNafp: {
    abbreviation: "ICNafp",
    name: "International Code of Nomenclature for algae, fungi, and plants",
    url: "https://www.iaptglobal.org/madrid-code-online",
  },
  ICNP: {
    abbreviation: "ICNP",
    name: "International Code of Nomenclature of Prokaryotes",
    url: "https://doi.org/10.1099/ijsem.0.006979",
  },
  ICVCN: {
    abbreviation: "ICVCN",
    name: "International Code of Virus Classification and Nomenclature",
    url: "https://ictv.global/about/code",
  },
  ICNCP: {
    abbreviation: "ICNCP",
    name: "International Code of Nomenclature for Cultivated Plants",
    url: "https://ishs.org/tag/icncp/",
  },
};
CODES.ICBN = CODES.ICNafp!;
CODES.ICNAFP = CODES.ICNafp!;

/** A code's abbreviation, linked to its text, with its full name on hover. */
export function CodeName({ code }: { code: string }) {
  const info = CODES[code];
  if (!info) return <>{code}</>;
  const abbr = <abbr title={info.name}>{info.abbreviation}</abbr>;
  return info.url ? <a href={info.url}>{abbr}</a> : abbr;
}
