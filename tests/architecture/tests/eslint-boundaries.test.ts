import { ESLint } from 'eslint'
import { join } from 'node:path'
import tseslint from 'typescript-eslint'
import { describe, expect, it } from 'vitest'
import { repoRoot } from './repo'

/**
 * Verifies that the ESLint configuration itself enforces the boundaries,
 * so editor feedback matches the architecture tests.
 */
const eslint = new ESLint({
  cwd: repoRoot,
  // Virtual files are not part of any tsconfig, so type-aware linting is disabled here.
  // Boundary rules do not need type information.
  overrideConfig: [tseslint.configs.disableTypeChecked],
})

async function restrictedImportErrors(file: string, code: string): Promise<number> {
  const [result] = await eslint.lintText(code, { filePath: join(repoRoot, file) })
  const messages = result?.messages ?? []
  const fatal = messages.filter((message) => message.fatal === true)
  expect(fatal, 'lintText must parse the probe').toEqual([])
  return messages.filter((message) => message.ruleId === 'no-restricted-imports').length
}

const cases: [file: string, specifier: string, expectError: boolean][] = [
  ['packages/core/src/index.ts', 'temporal-polyfill/full/implementation', true],
  ['packages/core/src/index.ts', 'react', true],
  ['packages/core/src/index.ts', '@day-kit/react', true],
  ['packages/core/src/index.ts', '@day-kit/date-engine/temporal', true],
  ['packages/core/src/index.ts', '@day-kit/date-engine', false],
  ['packages/date-engine/src/index.ts', 'temporal-polyfill/implementation', true],
  ['packages/date-engine/src/index.ts', '@day-kit/core', true],
  ['packages/date-engine/src/temporal/index.ts', 'temporal-polyfill/full/implementation', false],
  ['packages/date-engine/src/temporal/index.ts', 'temporal-polyfill/fns/PlainDate', true],
  ['packages/date-engine/src/temporal/index.ts', 'temporal-polyfill/implementation', false],
  ['packages/date-engine/src/temporal/index.ts', 'temporal-polyfill', true],
  ['packages/date-engine/src/temporal/index.ts', 'temporal-polyfill/full', true],
  ['packages/date-engine/src/temporal/index.ts', 'temporal-spec', true],
  ['packages/date-engine/src/temporal/index.ts', 'react', true],
  ['packages/core/src/temporal.ts', '@day-kit/date-engine/temporal', false],
  ['apps/playground/src/app.tsx', '@day-kit/date-engine', true],
  ['apps/playground/src/app.tsx', '@day-kit/core', false],
  ['packages/react/src/index.ts', '@day-kit/date-engine', true],
  ['packages/core/src/index.ts', '@day-kit/vue', true],
  ['packages/core/src/index.ts', 'vue', true],
  ['packages/vue/src/index.ts', '@day-kit/date-engine', true],
  ['packages/vue/src/index.ts', 'react', true],
  ['packages/vue/src/index.ts', 'vue', false],
  ['packages/vue/src/index.ts', '@day-kit/core', false],
  ['packages/core/src/index.ts', '@day-kit/svelte', true],
  ['packages/svelte/src/index.ts', '@day-kit/date-engine', true],
  ['packages/svelte/src/index.ts', 'react', true],
  ['packages/svelte/src/index.ts', 'svelte/reactivity', false],
  ['packages/core/src/index.ts', '@day-kit/gantt', true],
  ['packages/gantt/src/index.ts', '@day-kit/core', false],
  ['packages/gantt/src/index.ts', '@day-kit/date-engine', true],
  ['packages/gantt/src/index.ts', 'react', true],
]

describe('eslint boundary rules', () => {
  it.each(cases)('%s importing %s -> error: %s', async (file, specifier, expectError) => {
    const errors = await restrictedImportErrors(file, `export * from '${specifier}'\n`)
    expect(errors > 0).toBe(expectError)
  })
})
