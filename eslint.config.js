// @ts-check
import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/**
 * Import boundaries (see docs/architecture.md and docs/design-decisions.md).
 * Each layer may only import the layers below it.
 */
const temporalBan = {
  group: ['temporal-polyfill', 'temporal-polyfill/*', 'temporal-spec', 'temporal-spec/*'],
  message:
    'Only packages/date-engine/src/temporal/** may import temporal-polyfill (design decision: polyfill entrypoints), and only via */implementation.',
}
const frameworkBan = {
  group: [
    'react',
    'react/*',
    'react-dom',
    'react-dom/*',
    'vue',
    'svelte',
    'solid-js',
    '@angular/*',
  ],
  message: 'Framework imports are only allowed in framework adapters and the playground.',
}
const engineImplementationBan = {
  group: ['@day-kit/date-engine/temporal', '@day-kit/date-engine/temporal-gregorian'],
  message:
    'Core must depend on date-engine contracts only. Engine implementations are re-exported from src/temporal*.ts entry files.',
}
const upwardBan = (names) => ({
  group: names.flatMap((name) => [name, `${name}/*`]),
  message: 'Packages must not import layers above them (docs/architecture.md).',
})

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/coverage/**',
      '**/.turbo/**',
      '**/node_modules/**',
      '.tmp/**',
      // Type-checked against the published tarballs by tests/package-consumer/verify-packages.mjs.
      'tests/package-consumer/fixtures/**',
      // shadcn primitives: generated and overwritten by the shadcn CLI (`shadcn add`).
      'apps/registry/src/components/ui/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: [],
        },
        tsconfigRootDir: import.meta.dirname,
      },
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // Nested ternaries ("ladders") are hard to read: use early returns or lookup tables.
      'no-nested-ternary': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ExportDefaultDeclaration',
          message: 'Use named exports.',
        },
      ],
    },
  },
  // Tooling config files and module declarations (*.vue) require default exports.
  {
    files: ['**/*.config.ts', '**/*.config.js', '**/*.d.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
  {
    files: ['**/*.js', '**/*.mjs'],
    ...tseslint.configs.disableTypeChecked,
  },
  // Boundary: date-engine (contracts and helpers)
  {
    files: ['packages/date-engine/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            temporalBan,
            frameworkBan,
            upwardBan([
              '@day-kit/core',
              '@day-kit/react',
              '@day-kit/vue',
              '@day-kit/svelte',
              '@day-kit/gantt',
            ]),
          ],
        },
      ],
    },
  },
  // Boundary: the Temporal implementation only (design decision: polyfill entrypoints)
  {
    files: ['packages/date-engine/src/temporal/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^temporal-(?:polyfill|spec)(?!/(?:full/)?implementation$)',
              message:
                'Use temporal-polyfill/implementation or temporal-polyfill/full/implementation only (design decision: polyfill entrypoints).',
            },
            frameworkBan,
            upwardBan([
              '@day-kit/core',
              '@day-kit/react',
              '@day-kit/vue',
              '@day-kit/svelte',
              '@day-kit/gantt',
            ]),
          ],
        },
      ],
    },
  },
  // Boundary: core
  {
    files: ['packages/core/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            temporalBan,
            frameworkBan,
            engineImplementationBan,
            upwardBan(['@day-kit/react', '@day-kit/vue', '@day-kit/svelte', '@day-kit/gantt']),
          ],
        },
      ],
    },
  },
  // The only core files allowed to re-export engine implementations
  {
    files: ['packages/core/src/temporal.ts', 'packages/core/src/temporal-gregorian.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [temporalBan, frameworkBan] }],
    },
  },
  // Boundary: react adapter
  {
    files: ['packages/react/**'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            temporalBan,
            {
              group: ['@day-kit/date-engine', '@day-kit/date-engine/*'],
              message: 'The React adapter talks to @day-kit/core only.',
            },
          ],
        },
      ],
    },
  },
  // Boundary: vue adapter
  {
    files: ['packages/vue/**'],
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            temporalBan,
            {
              group: ['@day-kit/date-engine', '@day-kit/date-engine/*'],
              message: 'The Vue adapter talks to @day-kit/core only.',
            },
            {
              group: [
                'react',
                'react/*',
                'react-dom',
                'react-dom/*',
                'svelte',
                'solid-js',
                '@angular/*',
              ],
              message: 'The Vue adapter imports Vue only.',
            },
          ],
        },
      ],
    },
  },
  // Boundary: svelte adapter
  {
    files: ['packages/svelte/**'],
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            temporalBan,
            {
              group: ['@day-kit/date-engine', '@day-kit/date-engine/*'],
              message: 'The Svelte adapter talks to @day-kit/core only.',
            },
            {
              group: [
                'react',
                'react/*',
                'react-dom',
                'react-dom/*',
                'vue',
                'solid-js',
                '@angular/*',
              ],
              message: 'The Svelte adapter imports Svelte only.',
            },
          ],
        },
      ],
    },
  },
  // Boundary: gantt (framework-agnostic logic on top of core)
  {
    files: ['packages/gantt/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            temporalBan,
            frameworkBan,
            {
              group: ['@day-kit/date-engine', '@day-kit/date-engine/*'],
              message: 'The gantt package talks to @day-kit/core only.',
            },
            upwardBan(['@day-kit/react', '@day-kit/vue', '@day-kit/svelte']),
          ],
        },
      ],
    },
  },
  // Gantt tests create real calendars with the Temporal engine re-exported by core.
  {
    files: ['packages/gantt/tests/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
  // Adapter tests deliberately observe render-phase behaviour (render counters, captured instances).
  {
    files: ['packages/react/tests/**'],
    rules: { 'react-hooks/globals': 'off' },
  },
  // Playground and examples: public APIs only
  {
    files: ['apps/playground/**', 'apps/registry/**', 'examples/**'],
    plugins: { 'react-hooks': reactHooks },
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            temporalBan,
            {
              group: ['@day-kit/*/src/*', '@day-kit/date-engine', '@day-kit/date-engine/*'],
              message:
                'The playground and examples must use public package entrypoints of core and react only.',
            },
          ],
        },
      ],
    },
  },
  prettier,
)
