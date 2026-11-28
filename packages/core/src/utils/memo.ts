function sameDependencies(a: readonly unknown[], b: readonly unknown[]): boolean {
  if (a.length !== b.length) return false
  for (let index = 0; index < a.length; index++) {
    if (!Object.is(a[index], b[index])) return false
  }
  return true
}

/** Memoizes `compute` on a dependency list compared with `Object.is` (no deep equality). */
export function createMemo<TDependencies extends readonly unknown[], TResult>(
  getDependencies: () => TDependencies,
  compute: (dependencies: TDependencies) => TResult,
): () => TResult {
  let previous: { dependencies: TDependencies; result: TResult } | undefined
  return () => {
    const dependencies = getDependencies()
    if (previous !== undefined && sameDependencies(previous.dependencies, dependencies)) {
      return previous.result
    }
    const result = compute(dependencies)
    previous = { dependencies, result }
    return result
  }
}

export interface KeyedMemo {
  get<T>(key: string, dependencies: readonly unknown[], compute: () => T): T
  clear(): void
}

/** Default bound: far above what one screen needs (a month is a handful of entries). */
const defaultMaxEntries = 2048

/**
 * A per-instance store of memoized values addressed by key, bounded with least-recently-used
 * eviction. Keys include periods (`month-model:…`), so without a bound, scrolling through years of
 * months would keep every model alive. Evicting only costs a recomputation.
 */
export function createKeyedMemo(maxEntries: number = defaultMaxEntries): KeyedMemo {
  // A Map iterates in insertion order: re-inserting on use keeps the oldest entry first.
  const entries = new Map<string, { dependencies: readonly unknown[]; result: unknown }>()
  return {
    get<T>(key: string, dependencies: readonly unknown[], compute: () => T): T {
      const entry = entries.get(key)
      if (entry !== undefined && sameDependencies(entry.dependencies, dependencies)) {
        entries.delete(key)
        entries.set(key, entry)
        // The entry for this key was produced by the same `compute` type.
        return entry.result as T
      }
      const result = compute()
      entries.delete(key)
      entries.set(key, { dependencies: [...dependencies], result })
      if (entries.size > maxEntries) {
        const oldest = entries.keys().next()
        if (oldest.done !== true) entries.delete(oldest.value)
      }
      return result
    },
    clear() {
      entries.clear()
    },
  }
}
