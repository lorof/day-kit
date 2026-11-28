import { describe, expect, it } from 'vitest'
import { listRepoFiles } from './repo'

/** Names required by tooling or established conventions. */
const allowedExactNames = new Set(['README.md', 'LICENSE', 'CHANGELOG.md', 'CLAUDE.md'])

const kebabSegment = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function isKebabName(name: string): boolean {
  if (allowedExactNames.has(name)) return true
  // Dotfiles and dot-directories (.gitignore, .changeset) are tooling conventions.
  const withoutLeadingDot = name.startsWith('.') ? name.slice(1) : name
  // Every dot-separated part must be kebab-case: tsconfig.base.json, file-naming.test.ts.
  return withoutLeadingDot.split('.').every((part) => kebabSegment.test(part))
}

describe('file naming', () => {
  it('uses kebab-case for every file and directory', () => {
    const offenders = new Set<string>()
    for (const path of listRepoFiles()) {
      for (const segment of path.split('/')) {
        if (!isKebabName(segment)) offenders.add(path)
      }
    }
    expect([...offenders]).toEqual([])
  })

  it('accepts and rejects the expected names', () => {
    expect(isKebabName('create-calendar.ts')).toBe(true)
    expect(isKebabName('tsconfig.base.json')).toBe(true)
    expect(isKebabName('.changeset')).toBe(true)
    expect(isKebabName('createCalendar.ts')).toBe(false)
    expect(isKebabName('MonthModel.ts')).toBe(false)
    expect(isKebabName('month_model.ts')).toBe(false)
  })
})
