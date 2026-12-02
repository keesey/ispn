import { defineConfig } from "@pandacss/dev";
import { globalCss } from "./src/theme/global";
import { recipes } from "./src/theme/recipes";
import { semanticTokens, textStyles, tokens } from "./src/theme/tokens";

// The ISPN design system. `panda lib` packages this config and the styles used by the
// components in src/ for the apps, which opt in with `designSystem: "@ispn/ui"`.
export default defineConfig({
  // preset-base: utilities and conditions. preset-panda: the default theme (spacing, sizes,
  // breakpoints, colors). Both are needed; listing presets replaces Panda's defaults.
  //
  // Breakpoints (from preset-panda), mobile first:
  //   base  < 640px   phones
  //   sm   >= 640px   large phones
  //   md   >= 768px   tablets
  //   lg   >= 1024px  desktops
  //   xl   >= 1280px  wide desktops
  presets: ["@pandacss/preset-base", "@pandacss/preset-panda"],
  preflight: true,
  include: ["./src/**/*.{ts,tsx}"],
  outdir: "styled-system",
  globalCss,
  theme: {
    extend: {
      tokens,
      semanticTokens,
      textStyles,
      recipes,
    },
  },
});
