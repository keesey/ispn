# Society content

News, literature, officers, council, committees, membership, events and documents for
phylonames.org. Edited through the CMS; migrated from the JSON in the old `keesey/phylonames`
repository.

- `<page>.md`: a page's text, in Markdown, with YAML frontmatter for its title, description and
  any page settings. E.g. `about.md` for `/about`.
- `documents.md`: `/documents`. Its frontmatter lists sections (`id`, `title`, optional `text`),
  each with documents: `title`, `date` (to the day or the month), `files` (paths of files in
  `apps/phylonames/public/`, e.g. `/documents/PhyloCode5.pdf`) and an optional `note`. The page
  shows each file's format and size.
- `events.md`: `/events`. Its frontmatter lists the meetings: `id` (its anchor, e.g. `/events#ipnm1`),
  `title`, `start` and `end` dates, `location`, `program` and `announcement` (links, e.g. to PDFs),
  and `report`, a
  citation in the same form as in `literature.json`. Text below the frontmatter appears above the
  list.
- `governance.json`: the council (officers and members at large) and the committees, shown on
  `/about`. Each committee's `id` is its anchor there (`/about#cpn`).
- `literature.md`: the introduction to `/literature`, with its byline in the frontmatter.
- `literature.json`: the literature list, by category (each `id` is its anchor, e.g.
  `/literature#species`; titles take inline Markdown). A citation has `authors`, `year` and `title`, then either a `journal`
  (with `volume`, `issue` and `pages`), a `book` it is a chapter of (`title`, `editors`,
  `publisher`; `pages` gives the chapter's pages), or, for a whole book or thesis, `publisher` and
  `pageCount`. Optional: `url`, `doi`, `note`. Text fields take inline Markdown, e.g.
  `_Pyramidellidae_` for italics.
- `membership.md`: `/membership`. Its frontmatter lists the membership types (each `id` is its
  anchor, e.g. `/membership#student`; leave out `amount` for a donation) and the Treasurer's
  mailing address. The Treasurer's name and email come from `governance.json`.
- `news/<id>.md`: one news item each, named by date (`2024-10-02`, or `2020-06-08-a` and `-b`
  for two on one day). Frontmatter: `title`, `date`, `summary`, optional `link` (`href` and
  `label`). The three newest items appear on the home page. An item with text below its frontmatter gets
  its own page at `/news/<id>`.
- `paypal.json`: the PayPal account that membership and donation buttons pay into. It changes
  with the treasurer. Deliberately not editable in the CMS: change it in the repository.

## Editing in the CMS

Editors use [Pages CMS](https://pagescms.org), configured by `.pages.yml` at the root of the
repository. Each save is a commit to `main`, which Vercel deploys. When a file's shape changes
here, change its fields in `.pages.yml` to match: the CMS only shows the fields listed there
(it keeps other keys, since `settings.content.merge` is on, but editors cannot see or change
them).

The CMS may save an optional field an editor cleared as an empty string. The app reads empty
strings, nulls and empty lists as absent (`compact()` in `apps/phylonames/src/lib/society.ts`).

Uploaded files go to `apps/phylonames/public/documents/` (the Documents library) and
`apps/phylonames/public/pdf/` (Society PDFs: bylaws, forms, meeting programmes).

## Email addresses

Email addresses are stored whole, including in Markdown text (e.g. `<cantino@ohio.edu>`). The
site never puts them whole in the HTML: it sends "cantino at ohio.edu" and turns that into a
mailto link in the browser.
