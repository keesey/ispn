// Shared lint rules for packages/ and tools/. The Next.js apps have their own
// eslint.config.mjs, which ESLint finds first when run from inside an app.
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([
    "**/node_modules/**",
    "**/dist/**",
    "**/.turbo/**",
    "**/styled-system/**",
    "apps/**",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
]);
