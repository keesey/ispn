import { defineRecipe } from "@pandacss/dev";
import { cladeBand } from "./band";

/** Centered page column with side padding. */
export const container = defineRecipe({
  className: "container",
  base: {
    width: "full",
    maxWidth: "container",
    marginInline: "auto",
    paddingInline: "6",
  },
});

export const button = defineRecipe({
  className: "button",
  base: {
    display: "inline-flex",
    alignItems: "center",
    gap: "2",
    paddingInline: "4",
    paddingBlock: "2",
    border: "1px solid {colors.brand}",
    borderRadius: "control",
    fontFamily: "sans",
    fontSize: "ui",
    fontWeight: "600",
    lineHeight: "1.5",
    textDecoration: "none",
    cursor: "pointer",
    // Disabled buttons look it, and don't respond to hovering.
    _disabled: { opacity: 0.45, pointerEvents: "none" },
  },
  variants: {
    variant: {
      primary: {
        background: "brand",
        color: "onBrand",
        _visited: { color: "onBrand" },
        _hover: { background: "brand.dark", color: "onBrand" },
      },
      secondary: {
        background: "transparent",
        color: "brand",
        _visited: { color: "brand" },
        _hover: { background: "surface.tint", color: "brand.dark" },
      },
    },
  },
  defaultVariants: { variant: "primary" },
});

export const card = defineRecipe({
  className: "card",
  base: {
    padding: "6",
    border: "1px solid {colors.border}",
    borderRadius: "card",
    background: "surface",
    "& > *": { marginBlock: "0" },
    "& > * + *": { marginTop: "3" },
    "& > :is(h2, h3)": {
      color: "heading",
      fontFamily: "serif",
      fontSize: "xl",
      fontWeight: "600",
      lineHeight: "1.25",
    },
    "& > :is(h2, h3) a": {
      color: "inherit",
      textDecoration: "none",
      _hover: { textDecoration: "underline" },
    },
  },
  variants: {
    /** A brand-colored top edge, for cards that lead somewhere. */
    accent: {
      true: { borderTop: "4px solid {colors.brand}" },
    },
  },
});

/** Notes, examples and editorial comments, e.g. "Note 8.3.1" in the Code. */
export const note = defineRecipe({
  className: "note",
  base: {
    paddingInline: "6",
    paddingBlock: "4",
    borderLeft: "4px solid {colors.brand}",
    borderRadius: "0 {radii.card} {radii.card} 0",
    background: "surface.tint",
    fontSize: "0.9375em",
    "& > *": { marginBlock: "0" },
    "& > * + *": { marginTop: "2" },
    "& > .note__label, & > strong:first-child": {
      display: "block",
      color: "brand",
      fontFamily: "sans",
      fontSize: "sm",
      fontWeight: "700",
    },
  },
});

/**
 * Long-form reading text: Code articles, news, pages of the Society site.
 * Styles plain HTML, so content from the CMS needs no extra classes.
 */
export const prose = defineRecipe({
  className: "prose",
  base: {
    maxWidth: "measure",
    fontFamily: "serif",
    fontSize: "prose",
    lineHeight: "prose",
    hyphens: "auto",
    overflowWrap: "break-word",

    "& > *": { marginBlock: "0" },
    "& > * + *": { marginTop: "1em" },

    "& :is(h1, h2, h3, h4, h5, h6)": {
      color: "heading",
      fontWeight: "600",
      lineHeight: "1.25",
      hyphens: "manual",
      textWrap: "balance",
    },
    "& h1": { fontSize: "title" },
    "& h2": { marginTop: "2em", fontSize: "3xl" },
    "& h3": { marginTop: "1.75em", fontSize: "2xl" },
    "& :is(h4, h5, h6)": { marginTop: "1.5em", fontSize: "xl" },
    "& :is(h2, h3, h4, h5, h6) + *": { marginTop: "0.5em" },

    "& :is(ul, ol)": { paddingLeft: "1.5em" },
    "& ul": { listStyleType: "disc" },
    "& ol": { listStyleType: "decimal" },
    "& li + li": { marginTop: "0.35em" },
    "& li::marker": { color: "text.muted" },

    "& blockquote": {
      paddingLeft: "6",
      borderLeft: "3px solid {colors.logo.lilac}",
      color: "text.muted",
      fontStyle: "italic",
    },
    "& hr": {
      width: "24",
      height: "1",
      marginBlock: "12",
      border: "0",
      background: cladeBand,
    },
    "& dt": { fontWeight: "600" },
    "& dd": { marginLeft: "6" },
    "& figcaption": {
      marginTop: "2",
      color: "text.muted",
      fontFamily: "sans",
      fontSize: "sm",
    },
    "& code": { fontFamily: "mono", fontSize: "0.875em" },

    "& table": {
      width: "full",
      borderCollapse: "collapse",
      fontFamily: "sans",
      fontSize: "sm",
    },
    "& :is(th, td)": {
      paddingInline: "3",
      paddingBlock: "2",
      borderBottom: "1px solid {colors.border}",
      textAlign: "left",
      verticalAlign: "top",
    },
    "& th": {
      borderBottom: "2px solid {colors.border.strong}",
      color: "heading",
    },

    "& sup a": { textDecoration: "none" },
    "& .footnotes": {
      marginTop: "12",
      paddingTop: "4",
      borderTop: "1px solid {colors.border}",
      color: "text.muted",
      fontSize: "0.9375rem",
    },
    "& .taxon": { fontStyle: "italic" },
  },
});

export const recipes = { button, card, container, note, prose };
