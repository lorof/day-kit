import { describe, expect, it } from 'vitest'
import { getImportSpecifiers, listRepoFiles, readRepoFile } from './repo'

interface Violation {
  file: string
  specifier: string
  rule: string
}

const sourceFile = /\.(?:[cm]?[jt]sx?)$/
const frameworks = /^(?:react|react-dom|vue|svelte|solid-js|@angular\/.*)(?:\/.*)?$/
const allowedTemporalEntrypoints = new Set([
  'temporal-polyfill/implementation',
  'temporal-polyfill/full/implementation',
])

/** Framework adapters: each talks to @day-kit/core and its own framework only. */
const adapters = ['react', 'vue', 'svelte'] as const

function packageOf(name: string): RegExp {
  return new RegExp(`^${name.replace('/', '\\/')}(?:\\/.*)?$`)
}

function check(file: string, specifier: string): string | undefined {
  const isTemporal = /^temporal-(?:polyfill|spec)(?:\/.*)?$/.test(specifier)
  const inTemporalImplementation = file.startsWith('packages/date-engine/src/temporal/')

  if (isTemporal) {
    if (!inTemporalImplementation) return 'temporal-polyfill outside date-engine/src/temporal'
    if (!allowedTemporalEntrypoints.has(specifier)) return 'non-implementation polyfill entrypoint'
    return undefined
  }

  if (file.startsWith('packages/date-engine/')) {
    if (frameworks.test(specifier)) return 'framework import in date-engine'
    if (/^@day-kit\//.test(specifier)) return 'date-engine must not import workspace packages'
  }

  if (file.startsWith('packages/core/')) {
    if (frameworks.test(specifier)) return 'framework import in core'
    if (adapters.some((name) => packageOf(`@day-kit/${name}`).test(specifier)))
      return 'core imports a framework adapter'
    if (packageOf('@day-kit/gantt').test(specifier)) return 'core imports gantt'
    const isEngineImplementation = /^@day-kit\/date-engine\/temporal/.test(specifier)
    const isReexportEntry =
      file === 'packages/core/src/temporal.ts' || file === 'packages/core/src/temporal-gregorian.ts'
    if (isEngineImplementation && !isReexportEntry) return 'core imports an engine implementation'
  }

  for (const adapter of adapters) {
    if (!file.startsWith(`packages/${adapter}/`)) continue
    if (packageOf('@day-kit/date-engine').test(specifier)) return `${adapter} imports date-engine`
    const framework = /^(?:react|react-dom|vue|svelte|solid-js|@angular)/.exec(specifier)?.[0]
    if (framework !== undefined && !framework.startsWith(adapter)) {
      return `${adapter} adapter imports another framework`
    }
  }

  if (file.startsWith('packages/gantt/src/')) {
    if (frameworks.test(specifier)) return 'framework import in gantt'
    if (/^@day-kit\//.test(specifier) && specifier !== '@day-kit/core')
      return 'gantt talks to @day-kit/core only'
  }

  if (file.startsWith('apps/playground/')) {
    if (packageOf('@day-kit/date-engine').test(specifier)) return 'playground imports date-engine'
    if (/^@day-kit\/[^/]+\/src\//.test(specifier)) return 'playground imports package sources'
  }

  return undefined
}

function collectViolations(): Violation[] {
  const violations: Violation[] = []
  for (const file of listRepoFiles()) {
    if (!sourceFile.test(file)) continue
    if (!file.startsWith('packages/') && !file.startsWith('apps/')) continue
    for (const specifier of getImportSpecifiers(readRepoFile(file))) {
      const rule = check(file, specifier)
      if (rule !== undefined) violations.push({ file, specifier, rule })
    }
  }
  return violations
}

describe('import boundaries', () => {
  it('has no violations in the repository', () => {
    expect(collectViolations()).toEqual([])
  })

  it('detects violations (self-test of the checker)', () => {
    expect(check('packages/core/src/x.ts', 'temporal-polyfill')).toBeDefined()
    expect(check('packages/core/src/x.ts', 'react')).toBeDefined()
    expect(check('packages/core/src/x.ts', '@day-kit/date-engine/temporal')).toBeDefined()
    expect(check('packages/core/src/temporal.ts', '@day-kit/date-engine/temporal')).toBeUndefined()
    expect(check('packages/core/src/x.ts', '@day-kit/date-engine')).toBeUndefined()
    expect(check('packages/core/src/x.ts', '@day-kit/vue')).toBeDefined()
    expect(check('packages/core/src/x.ts', '@day-kit/gantt')).toBeDefined()
    expect(check('packages/gantt/src/x.ts', '@day-kit/core')).toBeUndefined()
    expect(check('packages/gantt/src/x.ts', '@day-kit/date-engine')).toBeDefined()
    expect(check('packages/gantt/src/x.ts', 'react')).toBeDefined()
    expect(check('packages/vue/src/x.ts', '@day-kit/date-engine')).toBeDefined()
    expect(check('packages/vue/src/x.ts', 'react')).toBeDefined()
    expect(check('packages/vue/src/x.ts', 'vue')).toBeUndefined()
    expect(check('packages/svelte/src/x.ts', 'svelte/reactivity')).toBeUndefined()
    expect(check('packages/svelte/src/x.ts', 'vue')).toBeDefined()
    expect(check('packages/core/src/x.ts', '@day-kit/svelte')).toBeDefined()
    expect(check('packages/react/src/x.ts', 'react-dom/server')).toBeUndefined()
    expect(
      check('packages/date-engine/src/temporal/x.ts', 'temporal-polyfill/fns/PlainDate'),
    ).toBeDefined()
    expect(
      check('packages/date-engine/src/temporal/x.ts', 'temporal-polyfill/full/implementation'),
    ).toBeUndefined()
    expect(
      check('packages/date-engine/src/contracts/x.ts', 'temporal-polyfill/implementation'),
    ).toBeDefined()
    expect(check('packages/date-engine/src/x.ts', '@day-kit/core')).toBeDefined()
    expect(check('packages/react/src/x.ts', '@day-kit/date-engine')).toBeDefined()
    expect(check('apps/playground/src/x.tsx', '@day-kit/core/src/state')).toBeDefined()
  })

  it('parses import forms', () => {
    const source = [
      "import a from 'a'",
      "import type { B } from 'b'",
      "import 'c'",
      "export * from 'd'",
      "export { e } from 'e'",
      "const f = await import('f')",
    ].join('\n')
    expect(getImportSpecifiers(source)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
  })
})
