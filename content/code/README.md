# PhyloCode text

Text of the PhyloCode, rendered by `apps/phylonames` under `/code/`. Migrated from the
hand-written HTML in the old `keesey/phylocode` repository by `tools/migrate`, then corrected by
hand. These files are now the source of the Code's text; edit them directly, and do not rerun
the migration over them.

- `toc.json`: the structure of the Code. The sidebar, breadcrumbs, previous and next links,
  and the contents on the title page are all generated from it. Entries marked
  `"redirect": true` (Division II, the chapters, the appendices) have no page of their own.
  Maintained by hand.
- `index.html`: the text of the title page at `/code/`, under the title.
- `errata.html`: corrections to the print edition, listed on the title page under the
  contents. Add an entry whenever the text here departs from the printed Code.
- `<path>/index.html`: the body of the page at `/code/<path>/`, as an HTML fragment. The title
  and navigation come from `toc.json`, so the fragment holds only the text.

Page bodies are HTML so that every `id` carries over unchanged: the Code is cited by these
addresses (e.g. `/code/articles/8#note-8.3.1`). Conventions:

- Numbered paragraphs are `<section id="article-8.1">`; notes, recommendations and examples
  are `<section id="note-8.1.1">` and so on, nested in the paragraph they belong to. The first
  heading of a section is its label, and the app turns it into a link to the section.
- Every `id` is unique within its page, and agrees with its heading: `article-8.1` for "8.1",
  `note-8.3.1` for "Note 8.3.1", `recommendation-8a` for "Recommendation 8A" (lowercase), and
  `<parent id>-example-<n>` for "Example <n>", e.g. `article-9.11-example-1`.
- A section's heading level follows its nesting: `<h2>` for a top-level section, `<h3>` for a
  section within it, and so on. The page title is the `<h1>`.
- Links to other pages of the Code have no trailing slash: `/code/articles/22#article-22.2`.
- Classes from the old site are kept and styled: `em.author`, `em.volume`, `cite.journal`,
  `li.citation`, `.footnotes`, `.footnote-link` and others.

Old URLs that moved (e.g. `/art8.html`, `/code/chapters/2`) redirect to their pages; the list
is in `apps/phylonames/next.config.ts`. Chapter I was one page holding Articles 1 to 3 until they
were split; `/code/chapters/1` now forwards each of its old fragments to the article page that
holds it.

A page listed in `toc.json` is only built once its `index.html` exists.
