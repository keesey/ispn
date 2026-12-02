import { css } from "@ispn/ui/css";

/**
 * Styles for the body of a Code page, applied together with the `prose` recipe. The bodies are
 * migrated HTML, so this styles their markup rather than adding classes to it:
 *
 *   <section id="article-8.1"><h2>8.1</h2><p>…</p>
 *     <section id="note-8.1.1"><h3>Note 8.1.1</h3><p>…</p></section>
 *   </section>
 *   <section id="recommendation-8a"><h2>Recommendation 8A</h2><p>…</p></section>
 */
export const codeText = css({
  "& section": { scrollMarginTop: "6" },
  "& section > *": { marginBlock: "0" },
  "& section > * + *": { marginTop: "0.75em" },
  "& > section + section": { marginTop: "2em" },

  // Article and recommendation numbers: small interface labels rather than large headings.
  "& section > h2": {
    marginTop: "0",
    color: "brand",
    fontFamily: "sans",
    fontSize: "md",
    fontWeight: "700",
    letterSpacing: "0.01em",
  },

  // Notes, recommendations and examples within an article.
  "& section section": {
    marginTop: "1.25em",
    paddingInline: "5",
    paddingBlock: "3",
    borderLeft: "3px solid {colors.logo.lilac}",
    borderRadius: "0 {radii.card} {radii.card} 0",
    background: "surface.raised",
    fontSize: "0.9375em",
  },
  "& section section[id^='recommendation-']": { borderLeftColor: "logo.steel" },
  "& section section > h3": {
    marginTop: "0",
    color: "text.muted",
    fontFamily: "sans",
    fontSize: "sm",
    fontWeight: "700",
  },

  // A section reached through a cited link, e.g. /code/articles/8/#note-8.3.1.
  "& section:target": {
    outline: "2px solid {colors.logo.aqua}",
    outlineOffset: "0.5em",
    borderRadius: "card",
  },
  "& section section:target": {
    outline: "none",
    background: "surface.tint",
    borderLeftColor: "brand",
  },
});
