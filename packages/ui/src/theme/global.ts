import { defineGlobalStyles } from "@pandacss/dev";

export const globalCss = defineGlobalStyles({
  html: {
    background: "brand.dark",
    textSizeAdjust: "100%",
    scrollPaddingTop: "8",
  },
  body: {
    background: "surface",
    color: "text",
    fontFamily: "sans",
    fontSize: "body",
    lineHeight: "body",
    WebkitFontSmoothing: "antialiased",
  },
  a: {
    color: "link",
    textDecorationLine: "underline",
    textDecorationThickness: "1px",
    textUnderlineOffset: "0.15em",
    _visited: { color: "link.visited" },
    _hover: { color: "link.hover", textDecorationThickness: "2px" },
  },
  ":focus-visible": {
    outline: "3px solid {colors.focus}",
    outlineOffset: "2px",
    borderRadius: "control",
  },
  "abbr[title]": { textDecoration: "none" },
  "::selection": { background: "logo.aqua", color: "logo.navy" },
  "cite, .taxon": { fontStyle: "italic" },
  "@media print": {
    body: { fontSize: "11pt" },
  },
});
