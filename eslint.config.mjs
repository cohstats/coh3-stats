// @ts-check
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/__tests__/**/*.ts",
      "**/*.yml",
      "**/*.yaml",
      ".next/**",
      "out/**",
      "coverage/**",
      "public/**",
      "playwright-report/**",
      "test-results/**",
      "next-env.d.ts",
    ],
  },
  {
    linterOptions: {
      reportUnusedDisableDirectives: true,
    },
  },
  // next/core-web-vitals is still not enabled here, same as with the old .eslintrc.js
  ...tseslint.configs.recommended,
  {
    rules: {
      // We shouldn't really use ANY but we can't have everything perfect
      "@typescript-eslint/no-explicit-any": "off",
      // We kinda need interface not type
      "@typescript-eslint/no-empty-interface": "off",
      "@typescript-eslint/no-empty-object-type": "off",
      // Disable ts ignore
      "@typescript-eslint/ban-ts-comment": "off",
      // Keep the typescript-eslint v7 behaviour: unused `catch (e)` bindings are allowed
      "@typescript-eslint/no-unused-vars": ["error", { caughtErrors: "none" }],
    },
  },
);
