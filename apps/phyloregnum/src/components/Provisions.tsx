import { hrefFrom } from "@ispn/ui";
import type { ReactNode } from "react";
import { CodeLink } from "./CodeLink";

/**
 * Text with its citations of the PhyloCode linked: "Art. 17.1", "Arts. 9.5–9.10", "Arts. 10.4,
 * 10.5", "Rec. 9.7B", "Note 9.4.1", "App. A". Each number in a list gets its own link.
 */

const KINDS: Record<string, string> = {
  art: "article",
  arts: "article",
  article: "article",
  articles: "article",
  rec: "recommendation",
  recs: "recommendation",
  recommendation: "recommendation",
  recommendations: "recommendation",
  note: "note",
  notes: "note",
};

const NUMBER = String.raw`\d+(?:\.\d+)*[A-Z]?`;
const CITATION = new RegExp(
  String.raw`\b(Arts?\.|Articles?|Recs?\.|Recommendations?|Notes?)\s+(${NUMBER}(?:(?:\s*[,–-]\s*|\s+and\s+)${NUMBER})*)|\b(?:App\.|Appendix)\s+([A-C])\b`,
  "g",
);

function link(kind: string, number: string, label: string, key: number): ReactNode {
  return (
    <CodeLink key={key} to={`${kind}-${number.toLowerCase()}`}>
      {label}
    </CodeLink>
  );
}

export function Provisions({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(CITATION)) {
    parts.push(text.slice(last, match.index));
    last = match.index + match[0].length;
    const [whole, word, numbers, appendix] = match;
    if (appendix) {
      parts.push(
        <a
          key={key++}
          href={hrefFrom("phyloregnum", "phylonames", `/code/appendices/${appendix.toLowerCase()}`)}
        >
          {whole}
        </a>,
      );
      continue;
    }
    const kind = KINDS[word!.replace(/\.$/, "").toLowerCase()]!;
    // The numbers, linked, and what separates them, as written. The first link includes the
    // word: "Art. 17.1"; "Arts. 10.4", "10.5".
    let prefix = `${word} `;
    for (const piece of numbers!.split(new RegExp(`(${NUMBER})`))) {
      if (new RegExp(`^${NUMBER}$`).test(piece)) {
        parts.push(link(kind, piece, prefix + piece, key++));
        prefix = "";
      } else {
        parts.push(piece);
      }
    }
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}

/** Text as is, or with its citations linked when it is a string. */
export function withProvisions(content: ReactNode): ReactNode {
  return typeof content === "string" ? <Provisions text={content} /> : content;
}
