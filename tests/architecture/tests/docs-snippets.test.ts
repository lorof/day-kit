import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..', '..', '..')
const marker = /<!-- example: (\S+) -->\s*```\w*\n([\s\S]*?)```/g

function markdownFiles(): string[] {
  const docs = readdirSync(join(root, 'docs'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => join(root, 'docs', name))
  const packages = readdirSync(join(root, 'packages')).map((name) =>
    join(root, 'packages', name, 'README.md'),
  )
  return [join(root, 'README.md'), ...docs, ...packages].filter((file) => {
    try {
      readFileSync(file)
      return true
    } catch {
      return false
    }
  })
}

const snippets = markdownFiles().flatMap((file) =>
  [...readFileSync(file, 'utf8').matchAll(marker)].map((match) => ({
    doc: relative(root, file),
    source: match[1] ?? '',
    code: match[2] ?? '',
  })),
)

describe('documentation snippets', () => {
  it('finds the marked examples', () => {
    expect(snippets.length).toBeGreaterThan(0)
  })

  it.each(snippets)('$doc shows $source verbatim', ({ source, code }) => {
    expect(code).toBe(readFileSync(join(root, source), 'utf8'))
  })
})
