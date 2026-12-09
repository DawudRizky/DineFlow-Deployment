import js from "@eslint/js";
import ts from "typescript-eslint";
export default ts.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/.next/**",
      "**/dist/**",
      "apps/api/src/generated/prisma/**",
      "**/next-env.d.ts",
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    ignores: [
      "apps/web/lib/api.ts",
      "apps/web/components/image-upload-field.tsx",
    ],
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "fetch",
          message:
            "Gunakan lib/api.ts agar transport, credential dan error handling tetap terpusat.",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@prisma/client", "**/apps/api/**"],
              message:
                "Frontend memakai kontrak publik; jangan impor ORM atau implementasi API.",
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector: "CallExpression[callee.property.name='toLocaleString']",
          message: "Gunakan formatter bersama dari @dineflow/contracts.",
        },
        {
          selector: "CallExpression[callee.property.name='toLocaleTimeString']",
          message: "Gunakan formatTime dari @dineflow/contracts.",
        },
        {
          selector: "NewExpression[callee.object.name='Intl']",
          message:
            "Definisikan formatter locale/timezone di contracts/formatting.ts.",
        },
        {
          selector:
            "JSXOpeningElement[name.name='input']:has(JSXAttribute[name.name='type'][value.value='file'])",
          message:
            "Gunakan ImageUploadField agar aturan upload dan penanganan file tidak diduplikasi.",
        },
      ],
    },
  },
  {
    files: ["**/*.mjs"],
    languageOptions: { globals: { process: "readonly" } },
  },
);
