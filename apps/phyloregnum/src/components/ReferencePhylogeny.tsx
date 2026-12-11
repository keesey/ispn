import { isWebUrl, type ReferencePhylogeny as ReferencePhylogenyData } from "@ispn/regnum-schema";
import type { ReactNode } from "react";
import { Citation } from "./Citation";

/** A web address as a link, or as text if it isn't one. */
function WebLink({ url, children }: { url: string; children?: ReactNode }) {
  return isWebUrl(url) ? <a href={url}>{children ?? url}</a> : <>{children ?? url}</>;
}

/**
 * A reference phylogeny, as App. A allows it to be cited: "Fig. 1 _in_ M. D. Ezcurra, … (2014).
 * …", a URL, or "Accession Tr12345 in TreeBASE".
 */
export function Phylogeny({ phylogeny }: { phylogeny: ReferencePhylogenyData }) {
  switch (phylogeny.kind) {
    case "publication": {
      const { figure, publication } = phylogeny;
      // References imported as text from the old pages already name the figure.
      const shownFigure = figure && !publication.title.includes(figure) ? figure : undefined;
      return (
        <li>
          {shownFigure && (
            <>
              {/^fig/i.test(shownFigure) ? shownFigure : `Fig. ${shownFigure}`} <em>in</em>{" "}
            </>
          )}
          <Citation publication={publication} />
        </li>
      );
    }
    case "url":
      return (
        <li>
          <WebLink url={phylogeny.url} />
        </li>
      );
    case "accession":
      return (
        <li>
          Accession {phylogeny.accession} in{" "}
          <WebLink url={phylogeny.repositoryUrl}>{phylogeny.repository}</WebLink>
        </li>
      );
  }
}
