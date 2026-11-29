import { describe, expect, it } from 'vitest'
import { readRepoFile } from './repo'

/**
 * DOM code shared by the framework adapters. The core has no DOM and there is no shared DOM
 * package, so each adapter carries a copy; the copies must not drift apart.
 */
const shared = ['src/row-lane-observer.ts', 'tests/fake-layout.ts']
const adapters = ['react', 'vue', 'svelte']

describe('files shared by the adapters', () => {
  it.each(shared)('%s is identical in every adapter', (file) => {
    const [first, ...rest] = adapters.map((adapter) => readRepoFile(`packages/${adapter}/${file}`))
    for (const copy of rest) expect(copy).toBe(first)
  })
})
