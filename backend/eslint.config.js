// ESLint "flat config" (the modern format). We lint our TypeScript source with the
// recommended JavaScript + TypeScript rule sets. The config file itself and build
// output are ignored.
const eslint = require("@eslint/js");
const tseslint = require("typescript-eslint");

module.exports = tseslint.config(
  { ignores: ["dist", "node_modules", "eslint.config.js"] },
  {
    files: ["**/*.ts"],
    extends: [eslint.configs.recommended, ...tseslint.configs.recommended],
    rules: {
      // Allow intentionally-unused names prefixed with "_" (e.g. Express's
      // required-but-unused `next` argument in error handlers).
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
);
