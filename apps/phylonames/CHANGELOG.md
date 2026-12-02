# Changelog

All notable changes to `@ispn/phylonames` are recorded here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Next.js app for phylonames.org, with placeholder home page. Pages are statically generated.
- Panda CSS, using the `@ispn/ui` design system; shared header and footer; new home page.
- The PhyloCode under `/code/`, built from `content/code/`: the title page with the contents, and
  every page of the Code with a table-of-contents sidebar, breadcrumbs, and previous and next
  links. Each section heading links to its own section, for citing.
- Permanent redirects, in `next.config.ts`, for every moved URL of the old Code site (e.g.
  `/art8.html`, `/code/chapters/2`).
- Articles 1 to 3 each have their own page, like the other articles, instead of sharing the
  Chapter I page. `/code/chapters/1` sends each of its old fragments (e.g. `#note-2.1.1`) to the
  article page that now holds it.
- URLs have no trailing slash (`/code/articles/8`). Addresses with one, as the old site used,
  redirect permanently.
- About page at `/about`: the Society's purpose, a donation button, and the council and
  committees, from `content/society/`. Email addresses are assembled in the browser, so they do
  not appear whole in the HTML. The Bylaws stay at `/pdf/ispn_bylaws.pdf`.
- Membership page at `/membership`: how to join, each membership type with its PayPal button,
  and the Treasurer's address. The Treasurer's name and email come from the council list. The
  membership form stays at `/pdf/ispn_membership.pdf`.
- News at `/news`: all 35 items, newest first, grouped by year, from `content/society/news/`. The
  eight with full articles have pages at `/news/<id>`; their old URLs (`/news/items/<id>`)
  redirect there. Email addresses in Society text appear as "name at domain".
- Latest News on the home page: the three newest news items, with a link to all news.
- Literature at `/literature`: the list of publications on phylogenetic nomenclature, by category,
  from `content/society/literature.json`, with the introduction from `literature.md`. Adds a
  category for the 14 items published so far in the _Bulletin of Phylogenetic Nomenclature_.
- Email addresses in Society text (e.g. in news items and the literature introduction) become
  mailto links in the browser, as on the About page, without appearing whole in the HTML.
- Events at `/events`: the Society's three meetings (2004, 2006, 2008), each with its dates, venue,
  program and published report, from `content/society/events.md`.
- Documents at `/documents`: earlier drafts of the _PhyloCode_ and an earlier version of the
  literature list, as PDF and Word files, from `content/society/documents.md`. The files keep
  their URLs under `/documents/`. The Halifax meeting's announcement is linked from Events.
- Structured data (schema.org JSON-LD) for search engines: the Society, with its webmaster as
  contact, and the site on every page; the _PhyloCode_ as a book, with each of its pages as a chapter and breadcrumbs; news
  articles; the meetings on the Events page; and the About page.
- `/sitemap.xml` (every page, generated from the content) and `/robots.txt`.
- Canonical URLs, and Open Graph and Twitter card tags, on every page, with a generated preview
  image (`/opengraph-image`) setting the Society's name in Gelasio italic, an open-source match
  for Georgia (bundled in `src/fonts/` with its license).
- Site icon (`icon.svg`, the tree from the logo), an Apple touch icon, and `/logo.png` for the
  organization in the structured data.
