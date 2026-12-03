import { hrefFrom } from "@ispn/ui";
import type { ReactNode } from "react";

/**
 * A link into the PhyloCode on phylonames.org, by the id of the paragraph: "article-9.15",
 * "recommendation-10.1a", "note-9.4.1", or "article-21" for a whole article.
 */
export function CodeLink({ to, children }: { to: string; children: ReactNode }) {
  const article = /-(\d+)/.exec(to)?.[1];
  const whole = /^article-\d+$/.test(to);
  const path = `/code/articles/${article}${whole ? "" : `#${to}`}`;
  return <a href={hrefFrom("phyloregnum", "phylonames", path)}>{children}</a>;
}
