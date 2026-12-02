import { defineConfig } from "@pandacss/dev";

// Styles come from the ISPN design system in packages/ui (built with `panda lib`).
// Panda scans this app's own files for css() calls and recipe variants.
export default defineConfig({
  designSystem: "@ispn/ui",
  preflight: true,
  include: ["./src/**/*.{ts,tsx}"],
  outdir: "styled-system",
});
