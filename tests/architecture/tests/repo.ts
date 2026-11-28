import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const repoRoot: string = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

/** Tracked and untracked-but-not-ignored files, relative to the repo root. */
export function listRepoFiles(): string[] {
  const output = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: repoRoot,
    encoding: 'utf8',
  })
  // Tracked files deleted in the working tree are still listed by git; skip them.
  return output.split('\n').filter((line) => line.length > 0 && existsSync(join(repoRoot, line)))
}

export function readRepoFile(path: string): string {
  return readFileSync(join(repoRoot, path), 'utf8')
}

const importPattern =
  /(?:^|[\s;])(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g

/** Module specifiers referenced by static imports, re-exports and dynamic imports. */
export function getImportSpecifiers(source: string): string[] {
  const specifiers: string[] = []
  for (const match of source.matchAll(importPattern)) {
    const specifier = match[1] ?? match[2]
    if (specifier !== undefined) specifiers.push(specifier)
  }
  return specifiers
}
