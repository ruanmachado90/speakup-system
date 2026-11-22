import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
      // Segurança (XSS, etapa 1): HTML montado em string só com escaparHtml()
      // em todo valor interpolado (src/utils/escaparHtml.js). O aviso fica
      // para lembrar de conferir; os usos atuais já foram revisados.
      'no-restricted-syntax': ['warn',
        {
          selector: "CallExpression[callee.property.name='write'][callee.object.property.name='document']",
          message: 'document.write: escape todo valor interpolado com escaparHtml() (src/utils/escaparHtml.js).',
        },
        {
          selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]",
          message: 'innerHTML/outerHTML: prefira textContent/createElement; se precisar de HTML, escape com escaparHtml().',
        },
      ],
    },
  },
  {
    // Testes rodam no Jest (jest.config.cjs) — expõe describe/it/expect/etc.
    files: ['**/*.test.{js,jsx}', '**/__tests__/**/*.{js,jsx}'],
    languageOptions: {
      globals: { ...globals.jest, ...globals.node },
    },
  },
])
