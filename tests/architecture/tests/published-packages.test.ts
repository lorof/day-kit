import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readRepoFile, repoRoot } from './repo'

interface PackageJson {
  name: string
  type?: string
  sideEffects?: boolean
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
}

const packages = ['date-engine', 'core', 'react', 'vue', 'svelte', 'gantt'] as const

function readPackageJson(name: string): PackageJson {
  return JSON.parse(readRepoFile(`packages/${name}/package.json`)) as PackageJson
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
}

function listDeclarationFiles(directory: string): string[] {
  if (!existsSync(directory)) return []
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.d\.[cm]?ts$/.test(file))
    .map((file) => join(directory, file))
}

describe('published packages', () => {
  it.each(packages)('%s is ESM and side-effect free', (name) => {
    const pkg = readPackageJson(name)
    expect(pkg.type).toBe('module')
    expect(pkg.sideEffects).toBe(false)
  })

  it('keeps react a peer dependency of the adapter only', () => {
    expect(readPackageJson('react').peerDependencies).toHaveProperty('react')
    expect(readPackageJson('react').dependencies).not.toHaveProperty('react')
    expect(readPackageJson('core').dependencies ?? {}).not.toHaveProperty('react')
    expect(readPackageJson('date-engine').dependencies ?? {}).not.toHaveProperty('react')
  })

  it('keeps vue a peer dependency of the Vue adapter only', () => {
    expect(readPackageJson('vue').peerDependencies).toHaveProperty('vue')
    expect(readPackageJson('vue').dependencies).not.toHaveProperty('vue')
    expect(readPackageJson('core').dependencies ?? {}).not.toHaveProperty('vue')
  })

  it('keeps svelte a peer dependency of the Svelte adapter only', () => {
    expect(readPackageJson('svelte').peerDependencies).toHaveProperty('svelte')
    expect(readPackageJson('svelte').dependencies).not.toHaveProperty('svelte')
    expect(readPackageJson('core').dependencies ?? {}).not.toHaveProperty('svelte')
  })

  it('declares temporal-polyfill only in date-engine', () => {
    expect(readPackageJson('date-engine').dependencies).toHaveProperty('temporal-polyfill')
    expect(readPackageJson('core').dependencies ?? {}).not.toHaveProperty('temporal-polyfill')
    expect(readPackageJson('react').dependencies ?? {}).not.toHaveProperty('temporal-polyfill')
    expect(readPackageJson('vue').dependencies ?? {}).not.toHaveProperty('temporal-polyfill')
    expect(readPackageJson('svelte').dependencies ?? {}).not.toHaveProperty('temporal-polyfill')
  })

  it.each(packages)('%s declarations do not reference Temporal types', (name) => {
    const files = listDeclarationFiles(join(repoRoot, 'packages', name, 'dist'))
    expect(files.length, `build ${name} before running architecture tests`).toBeGreaterThan(0)
    for (const file of files) {
      const source = stripComments(readRepoFile(file.slice(repoRoot.length + 1)))
      expect(source, file).not.toMatch(/['"]temporal-(?:polyfill|spec)/)
      expect(source, file).not.toMatch(/\bTemporal\s*\./)
      expect(source, file).not.toMatch(/\b(?:PlainDate|PlainDateTime|ZonedDateTime|PlainTime)\b/)
    }
  })

  it('detects leaked Temporal types (self-test)', () => {
    const leak =
      "import { Temporal } from 'temporal-polyfill'\nexport declare const x: Temporal.PlainDate"
    expect(stripComments(leak)).toMatch(/['"]temporal-(?:polyfill|spec)/)
    expect(stripComments('/** Temporal.PlainDate */ export {}')).not.toMatch(/\bTemporal\s*\./)
  })
})
