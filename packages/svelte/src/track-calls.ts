/**
 * Returns a frozen copy of `target` whose methods call `track()` first. Reading a model through any
 * method inside a template or `$derived` therefore registers a Svelte dependency on the calendar.
 */
export function trackCalls<TTarget extends object>(target: TTarget, track: () => unknown): TTarget {
  const tracked: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(target)) {
    tracked[key] =
      typeof value === 'function'
        ? (...args: unknown[]): unknown => {
            track()
            return (value as (...parameters: unknown[]) => unknown)(...args)
          }
        : value
  }
  return Object.freeze(tracked) as TTarget
}
