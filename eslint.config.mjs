import parser from "@typescript-eslint/parser";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import outtrue from "outtrue";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    languageOptions: {
      parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { "design-system": outtrue },
    rules: outtrue.configs.recommended.rules,
    settings: {
      // No src folder: "@/components/ui/button" is components/ui/button.
      "design-system": { alias: { "@/": "" }, primitives: "@/components/ui" },
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Drawing sources and the teardown skill's own scripts.
    "tools/**",
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
