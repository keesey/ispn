import { css } from "@ispn/ui/css";

/** Sections headed by a short label ("8.1", "Note 8.1.1", "Recommendation 8A"). */
const labelled =
  'section:is([id^="article-"][id*="."], [id^="note-"], [id^="recommendation-"], [id^="example-"])';
/** Notes, recommendations and examples that belong to a numbered paragraph: shown as boxes. */
const boxed =
  'section[id*="."] > section:is([id^="note-"], [id^="recommendation-"], [id^="example-"])';

/**
 * Styles for the body of a Code page, applied together with the `prose` recipe. The bodies are
 * migrated HTML, so this styles their markup (section ids, and the classes of the old site)
 * rather than adding classes to it:
 *
 *   <section id="article-8.1"><h2>8.1</h2><p>…</p>
 *     <section id="note-8.1.1"><h3>Note 8.1.1</h3><p>…</p></section>
 *   </section>
 *   <section id="recommendation-8a"><h2>Recommendation 8A</h2><p>…</p></section>

 */
export const codeText = css({
  "& :is(section, dt, li)[id]": { scrollMarginTop: "6" },
  "& section > *": { marginBlock: "0" },
  "& section > * + *": { marginTop: "0.75em" },
  "& section + section": { marginTop: "2em" },

  // Article and recommendation numbers, and figure numbers ("Fig. 1"): small interface labels
  // rather than large headings.
  [`& :is(${labelled}, figcaption) > :is(h2, h3, h4, h5, h6)`]: {
    marginTop: "0",
    color: "brand",
    fontFamily: "sans",
    fontSize: "md",
    fontWeight: "700",
    letterSpacing: "0.01em",
  },

  [`& ${boxed}`]: {
    marginTop: "1.25em",
    paddingInline: "5",
    paddingBlock: "3",
    borderLeft: "3px solid {colors.logo.lilac}",
    borderRadius: "0 {radii.card} {radii.card} 0",
    background: "surface.raised",
    fontSize: "0.9375em",
    '&[id^="recommendation-"]': { borderLeftColor: "logo.steel" },
    "& > :is(h3, h4, h5, h6)": { color: "text.muted", fontSize: "sm" },
  },

  // Each section heading links to its own section, so clicking it puts a citable URL in the
  // address bar. The link looks like the heading; a "#" appears on hover and focus.
  "& .section-link": {
    color: "inherit",
    textDecoration: "none",
    _visited: { color: "inherit" },
    _hover: { color: "inherit", textDecoration: "underline" },
    _after: {
      content: '"#"',
      // inline-block keeps the heading's hover underline off the "#".
      display: "inline-block",
      marginLeft: "0.35em",
      color: "logo.steel",
      fontWeight: "400",
      opacity: "0",
      transition: "opacity 0.15s",
    },
    "&:is(:hover, :focus-visible)::after": { opacity: "1" },
  },

  // Whatever a cited link points to, e.g. /code/articles/8#note-8.3.1 or /code/glossary#clade.
  "& section:target": {
    outline: "2px solid {colors.logo.aqua}",
    outlineOffset: "0.5em",
    borderRadius: "card",
  },
  [`& ${boxed}:target`]: { outline: "none", background: "surface.tint", borderLeftColor: "brand" },
  "& :is(dt, li):target": {
    background: "surface.tint",
    boxShadow: "-0.5em 0 0 {colors.surface.tint}, 0.5em 0 0 {colors.surface.tint}",
  },

  // Bibliographic markup from the old site: authors and editors in roman, volumes in bold,
  // titles of articles (as opposed to books and journals) in roman.
  "& em:is(.author, .editor)": { fontStyle: "normal" },
  "& em.volume": { fontStyle: "normal", fontWeight: "700" },
  "& cite.article-title": { fontStyle: "normal" },
  "& cite cite": { fontStyle: "normal" },
  "& .symbol": { fontFamily: '"MS Mincho", serif' },

  // Literature Cited: one citation per item, with a hanging indent.
  "& li.citation": {
    listStyle: "none",
    paddingLeft: "1.5em",
    textIndent: "-1.5em",
  },

  // Glossary.
  "& dl > dd": { marginBottom: "1em" },

  // Index: nested lists without bullets.
  "& section > ul:not(.footnotes)": {
    paddingLeft: "0",
    listStyle: "none",
    "& ul": { listStyle: "none", paddingLeft: "1.5em" },
    "& li": { marginTop: "0.25em" },
  },

  // Numbered headings (Appendix A: "1. Registration procedures"): the list item's number in the
  // same type as the heading that starts it.
  "& ol > li:has(> h2:first-child)::marker": {
    color: "heading",
    fontFamily: "serif",
    fontSize: "3xl",
    fontWeight: "600",
  },
  "& ol > li > h2:first-child": { marginTop: "0" },
  "& ol > li + li:has(> h2:first-child)": { marginTop: "2em" },
  // Paragraphs within a list item (prose spaces only top-level blocks).
  "& li > p + p": { marginTop: "0.75em" },

  // Footnotes.
  "& .footnote-link": {
    fontSize: "0.7em",
    lineHeight: "0",
    verticalAlign: "super",
    textDecoration: "none",
  },
  "& .footnotes": {
    marginTop: "3em",
    paddingTop: "1em",
    paddingLeft: "1.5em",
    borderTop: "1px solid {colors.border}",
    color: "text.muted",
    fontSize: "0.875em",
    "& li + li": { marginTop: "0.5em" },
  },
  "& ul.footnotes": { listStyle: "none" },
  "& .list-marker": { display: "inline-block", width: "1.5em", marginLeft: "-1.5em" },

  // Figures (inline SVG) and Appendix C's table.
  "& figure": { marginInline: "0", textAlign: "center", breakInside: "avoid" },
  "& figure > :is(svg, img)": { maxWidth: "full", height: "auto" },
  "& figcaption": { textAlign: "left" },
  // The caption's links point into the figure ("X" → #fig-1-x, "(a)" → #fig-1a): mark what
  // the link points to: a letter with a halo, a panel in color. (The figure sets its lines'
  // color inline, so only !important overrides it.)
  "& figure text:target": {
    fill: "brand",
    stroke: "logo.aqua",
    strokeWidth: "8px",
    strokeLinejoin: "round",
    paintOrder: "stroke",
  },
  "& figure g:target": { filter: "drop-shadow(0 0 3px {colors.logo.aqua})" },
  "& figure g:target text": { fill: "brand" },
  '& figure g:target g[style*="stroke"]': { stroke: "brand !important" },
  "& td:empty::after": { content: '"—"', color: "text.muted" },
  "& td.section-header": {
    paddingTop: "4",
    background: "surface.raised",
    color: "heading",
    fontWeight: "700",
  },
});
