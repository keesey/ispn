# Changelog

All notable changes to `@ispn/ui` are recorded here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Panda CSS design system, packaged with `panda lib`; apps opt in with `designSystem: "@ispn/ui"`.
- Tokens from the PhyloCode logo palette, with semantic color tokens whose text colors meet WCAG AA contrast on white; font, size, radius and text-style tokens.
- Recipes: `container`, `button`, `card`, `note` and `prose` (long-form text, styled from plain HTML so CMS content needs no classes).
- Global styles for links, focus rings, selection and print.
- `PhyloCodeLogo` and `CladeMark` components.
- `SiteHeader` and `SiteFooter` shared by phylonames.org and phyloregnum.org, with navigation that links across the two sites and a small-screen menu that needs no JavaScript.
- Footer links to the _Bulletin of Phylogenetic Nomenclature_ and to _Phylonyms_, beside ISPN, PhyloCode and RegNum.
- Removed the webmaster email address from the footer; the address does not work.
- The footer and the Not Found page give support@phylonames.org (`SUPPORT_EMAIL`) as the address for problems.
- `CladeMark` no longer clips the sides of the outer clade (its viewBox was too narrow).
- `SiteHeader` takes the current `pathname` and marks the section it falls under (`aria-current="page"` on the section's own page, `"true"` below it); `navItemForPath` finds it.
- The header's mark is as tall as the name and tagline beside it (or the name alone, where the tagline is hidden), so it lines up with them.
