import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readRepoFile, repoRoot } from './repo'

interface PackageJson {
  readonly name: string
  readonly version?: string
  readonly private?: boolean
}

interface ChangesetConfig {
  readonly fixed: readonly (readonly string[])[]
  readonly linked: readonly (readonly string[])[]
}

/** Every published package: the non-private ones under packages/ (core, adapters, engine). */
function publishedPackages(): PackageJson[] {
  return readdirSync(join(repoRoot, 'packages'))
    .map((name) => JSON.parse(readRepoFile(`packages/${name}/package.json`)) as PackageJson)
    .filter((pkg) => pkg.private !== true)
}

/**
 * The library ships in lockstep: core, the engine and every framework adapter always share one
 * version, so `@day-kit/vue@2.3.0` works with `@day-kit/core@2.3.0`. A new adapter fails here until
 * it is added to the Changesets `fixed` group.
 */
describe('lockstep versions', () => {
  const packages = publishedPackages()
  const config = JSON.parse(readRepoFile('.changeset/config.json')) as ChangesetConfig

  it('puts every published package in one Changesets fixed group', () => {
    expect(config.linked).toEqual([])
    expect(config.fixed).toHaveLength(1)
    expect([...(config.fixed[0] ?? [])].sort()).toEqual(packages.map((pkg) => pkg.name).sort())
  })

  it('gives every published package the same version', () => {
    const versions = new Set(packages.map((pkg) => pkg.version))
    expect([...versions]).toHaveLength(1)
  })
})
