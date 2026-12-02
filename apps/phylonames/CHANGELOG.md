# Changelog

All notable changes to `@ispn/phylonames` are recorded here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Next.js app for phylonames.org, built as a static export, with placeholder home page.
- Panda CSS, using the `@ispn/ui` design system; shared header and footer; new home page.
- The PhyloCode under `/code/`, built from `content/code/`: the title page with the contents, and
  every page of the Code with a table-of-contents sidebar, breadcrumbs, and previous and next
  links. Each section heading links to its own section, for citing.
- Redirects for every moved URL of the old Code site (e.g. `/art8.html`, `/code/chapters/2/`),
  keeping any fragment in the requested URL.
