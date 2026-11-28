// Copies each example file into the Markdown blocks marked `<!-- example: path -->`.
// tests/architecture/tests/docs-snippets.test.ts fails when they differ; run `pnpm docs:sync` to fix that.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const marker = /<!-- example: (\S+) -->\s*```(\w*)\n[\s\S]*?```/g
const files = [
  'README.md',
  'docs/examples.md',
  'docs/features.md',
  'packages/core/README.md',
  'packages/react/README.md',
  'packages/vue/README.md',
  'packages/svelte/README.md',
]

for (const file of files) {
  const path = join(root, file)
  const before = readFileSync(path, 'utf8')
  const after = before.replace(
    marker,
    (_, source, lang) =>
      `<!-- example: ${source} -->\n\n\`\`\`${lang}\n${readFileSync(join(root, source), 'utf8')}\`\`\``,
  )
  if (after !== before) {
    writeFileSync(path, after)
    console.log(`updated ${file}`)
  }
}
