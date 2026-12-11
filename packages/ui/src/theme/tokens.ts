import { defineSemanticTokens, defineTextStyles, defineTokens } from "@pandacss/dev";

/**
 * Raw values. Colors come from the PhyloCode logo; "mist" is a neutral scale tinted toward
 * the logo blue. Components should use the semantic tokens below rather than these.
 */
export const tokens = defineTokens({
  colors: {
    logo: {
      /** Frame and wordmark. 8.4:1 on white. */
      blue: { value: "#08527b" },
      /** Darker shade of the logo blue. 15.1:1 on white. */
      navy: { value: "#04293d" },
      /** Dark end of the branch gradient. 3.9:1 on white: large text, borders, focus rings. */
      steel: { value: "#4888ad" },
      /** Light end of the branch gradient. Decorative, or text on navy. */
      aqua: { value: "#b2eced" },
      /** Outer, middle and inner clades. Decorative only. */
      lilac: { value: "#9cadf7" },
      orchid: { value: "#ce84ef" },
      cyan: { value: "#b5ffff" },
    },
    mist: {
      50: { value: "#f6f9fb" },
      100: { value: "#eef4f8" },
      200: { value: "#d5dde3" },
      400: { value: "#9fb2bf" },
      /** 3.5:1 on white: the least for the edges of form controls (WCAG 1.4.11). */
      500: { value: "#7a8c99" },
      /** 4.9:1 on white, 4.6:1 on mist.50: the lightest text that passes AA. */
      600: { value: "#64737f" },
      700: { value: "#4f5f6b" },
      900: { value: "#1c2730" },
    },
  },
  fonts: {
    /** Reading text: articles of the Code, news, literature. */
    serif: {
      value:
        '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", "Source Serif 4", Georgia, serif',
    },
    /** Interface text: navigation, buttons, forms, data tables. */
    sans: {
      value: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    },
    /** The wordmark face used in the logo. */
    display: { value: 'Georgia, "Times New Roman", Times, serif' },
    mono: {
      value: 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
    },
  },
  fontSizes: {
    ui: { value: "0.9375rem" },
    body: { value: "1.0625rem" },
    prose: { value: "1.125rem" },
    title: { value: "clamp(2rem, 1.5rem + 2vw, 2.625rem)" },
  },
  lineHeights: {
    body: { value: "1.6" },
    prose: { value: "1.65" },
  },
  sizes: {
    /** Width of a readable column of text. */
    measure: { value: "68ch" },
    container: { value: "72rem" },
  },
  radii: {
    control: { value: "4px" },
    card: { value: "8px" },
  },
});

/** Colors by role. Every text color passes WCAG AA on `surface`. */
export const semanticTokens = defineSemanticTokens({
  colors: {
    text: {
      DEFAULT: { value: "{colors.mist.900}" },
      muted: { value: "{colors.mist.700}" },
      /** Placeholder hints in form fields: passes AA, but light enough not to read as an entry. */
      placeholder: { value: "{colors.mist.600}" },
    },
    heading: { value: "{colors.logo.navy}" },
    link: {
      DEFAULT: { value: "{colors.logo.blue}" },
      visited: { value: "#6b3d8f" },
      hover: { value: "{colors.logo.navy}" },
    },
    focus: { value: "{colors.logo.steel}" },
    surface: {
      DEFAULT: { value: "#ffffff" },
      raised: { value: "{colors.mist.50}" },
      tint: { value: "{colors.mist.100}" },
    },
    border: {
      DEFAULT: { value: "{colors.mist.200}" },
      strong: { value: "{colors.mist.400}" },
      /** The edge of a text field, select or textarea: 3.5:1 on white, 3.3:1 on raised surfaces. */
      control: { value: "{colors.mist.500}" },
    },
    brand: {
      DEFAULT: { value: "{colors.logo.blue}" },
      dark: { value: "{colors.logo.navy}" },
    },
    onBrand: {
      DEFAULT: { value: "#ffffff" },
      accent: { value: "{colors.logo.aqua}" },
    },
    /** Caution, e.g. a name registered but not yet published. The text is 7.3:1 on the surface; the border is decorative. */
    warning: {
      DEFAULT: { value: "#6b4a00" },
      surface: { value: "#fff4c2" },
      border: { value: "#e0a800" },
    },
    /** Approval, e.g. a name the CPN has conserved. The text is 7.1:1 on the surface; the border is decorative. */
    success: {
      DEFAULT: { value: "#1e5b2e" },
      surface: { value: "#dcf5e1" },
      border: { value: "#3fa25a" },
    },
    /**
     * The text a search matched, as its fill and the glow around it. The text keeps its own
     * color: link blue is 7.7:1 on it.
     */
    highlight: { value: "#fff6b8" },
    /** An error, e.g. a field that isn't filled in correctly. 6.5:1 on the surface. */
    danger: {
      DEFAULT: { value: "#b3261e" },
    },
  },
});

export const textStyles = defineTextStyles({
  /** Small label above a title. */
  eyebrow: {
    value: {
      fontFamily: "sans",
      fontSize: "sm",
      fontWeight: "600",
      letterSpacing: "0.06em",
      textTransform: "uppercase",
    },
  },
  /** Page title outside of long-form text. */
  title: {
    value: {
      fontFamily: "serif",
      fontSize: "title",
      fontWeight: "600",
      lineHeight: "1.25",
      textWrap: "balance",
    },
  },
  /** Introductory paragraph under a title. */
  lede: {
    value: {
      fontSize: "xl",
      lineHeight: "body",
    },
  },
});
