/**
 * Design tokens for the ISPN sites, taken from the PhyloCode logo.
 *
 * The same values are defined as CSS custom properties in `styles.css`
 * (`--ispn-*`). Use the CSS variables in stylesheets; use these constants only
 * where CSS can't reach (SVG generated in code, charts, social images).
 */

/** Raw colors from the PhyloCode logo. */
export const palette = {
  /** Frame and wordmark. Primary brand color. 8.4:1 on white. */
  blue: "#08527b",
  /** Darker shade of the primary blue. 15.1:1 on white. */
  navy: "#04293d",
  /** Dark end of the branch gradient. 3.9:1 on white: large text, borders and focus rings only. */
  steel: "#4888ad",
  /** Light end of the branch gradient. Decorative, or text on navy. */
  aqua: "#b2eced",
  /** Outer clade. Decorative only. */
  lilac: "#9cadf7",
  /** Middle clade. Decorative only. */
  orchid: "#ce84ef",
  /** Inner clade. Decorative only. */
  cyan: "#b5ffff",
} as const;

/** Colors by role. Every text color here passes WCAG AA on `surface`. */
export const color = {
  text: "#1c2730",
  textMuted: "#4f5f6b",
  heading: palette.navy,
  link: palette.blue,
  linkVisited: "#6b3d8f",
  linkHover: palette.navy,
  focus: palette.steel,
  surface: "#ffffff",
  surfaceRaised: "#f6f9fb",
  surfaceTint: "#eef4f8",
  border: "#d5dde3",
  borderStrong: "#9fb2bf",
  brand: palette.blue,
  brandDark: palette.navy,
  onBrand: "#ffffff",
  onBrandAccent: palette.aqua,
} as const;

export const font = {
  /** Reading text: articles of the Code, news, literature. */
  serif:
    '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", "Source Serif 4", Georgia, serif',
  /** Interface text: navigation, buttons, forms, tables of data. */
  sans: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  /** The wordmark face used in the logo. */
  display: 'Georgia, "Times New Roman", Times, serif',
  mono: 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
} as const;

/** Width of a readable column of text. */
export const measure = "68ch";
