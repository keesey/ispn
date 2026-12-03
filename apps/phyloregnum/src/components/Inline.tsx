import { Fragment, type ReactNode } from "react";

/**
 * Inline Markdown from RegNum records as React elements: _italics_ (taxon names), [links](url),
 * bare URLs and backslash escapes. No HTML is passed through.
 */
export function Inline({ text }: { text: string | undefined }) {
  if (!text) return null;
  return <>{render(text)}</>;
}

const TOKEN =
  /\\([_*\\[\]])|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(?<![\\\w])_(.+?)_(?!\w)|(https?:\/\/[^\s<>"]*[^\s<>".,;:)])/g;

function render(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const [, escaped, linkText, href, italic, url] = match;
    const key = match.index;
    if (escaped) nodes.push(escaped);
    else if (href)
      nodes.push(
        <a key={key} href={href}>
          {render(linkText!)}
        </a>,
      );
    else if (url)
      nodes.push(
        <a key={key} href={url}>
          {url}
        </a>,
      );
    else nodes.push(<em key={key}>{render(italic!)}</em>);
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes.map((node, i) =>
    typeof node === "string" ? <Fragment key={`t${i}`}>{node}</Fragment> : node,
  );
}
