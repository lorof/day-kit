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

/** A per-instance store of memoized values addressed by key. */
export function createKeyedMemo(): KeyedMemo {
  const entries = new Map<string, { dependencies: readonly unknown[]; result: unknown }>()
  return {
    get<T>(key: string, dependencies: readonly unknown[], compute: () => T): T {
      const entry = entries.get(key)
      if (entry !== undefined && sameDependencies(entry.dependencies, dependencies)) {
        // The entry for this key was produced by the same `compute` type.
        return entry.result as T
      }
      const result = compute()
      entries.set(key, { dependencies: [...dependencies], result })
      return result
    },
    clear() {
      entries.clear()
    },
  }
}
