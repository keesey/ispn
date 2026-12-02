# PhyloCode text

Text of the PhyloCode, rendered by `apps/phylonames` under `/code/`. Migrated from the
hand-written HTML in the old `keesey/phylocode` repository.

- `toc.json`: the structure of the Code. The sidebar, breadcrumbs, previous and next links,
  and the contents page at `/code/` are all generated from it. Entries marked `"redirect": true`
  (Division II, the chapters, the appendices index) have no page of their own.
- `<path>/index.html`: the body of the page at `/code/<path>/`, as an HTML fragment. The title
  and navigation come from `toc.json`, so the fragment holds only the text.

Page bodies are HTML so that every section `id` carries over unchanged: the Code is cited by
these addresses (e.g. `/code/articles/8/#note-8.3.1`). Conventions:

- Numbered paragraphs and top-level recommendations are `<section id="article-8.1">` with an
  `<h2>`. Notes, recommendations and examples within them are nested `<section>`s with an `<h3>`.
- Links to other pages of the Code end in a slash: `/code/articles/22/#article-22.2`.

A page listed in `toc.json` is only built once its `index.html` exists.
