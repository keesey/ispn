import { isWebUrl, type ReferencePhylogeny as ReferencePhylogenyData } from "@ispn/regnum-schema";
import { Citation } from "./Citation";

/** "Fig. 1 _in_ M. D. Ezcurra, … (2014). …": the figure or tree first, then where it is. */
export function Phylogeny({ phylogeny }: { phylogeny: ReferencePhylogenyData }) {
  const { figure, publication, url } = phylogeny;
  // References imported as text from the old pages already name the figure.
  const shownFigure = figure && !publication?.title.includes(figure) ? figure : undefined;
  return (
    <li>
      {shownFigure && (
        <>
          {/^fig/i.test(shownFigure) ? shownFigure : `Fig. ${shownFigure}`}
          {(publication || url) && (
            <>
              {" "}
              <em>in</em>{" "}
            </>
          )}
        </>
      )}
      {publication && <Citation publication={publication} />}
      {!publication && url && (isWebUrl(url) ? <a href={url}>{url}</a> : url)}
    </li>
  );
}
