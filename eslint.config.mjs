import js from '@eslint/js';
import next from 'eslint-config-next';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: ['.next/**', 'node_modules/**', 'storage/**', 'drizzle/**', '.claude/**', 'docs/**', 'design-system/**'],
  },
  js.configs.recommended,
  ...next,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}', 'scripts/**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
);
