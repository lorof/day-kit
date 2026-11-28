import { useCallback, useState } from 'react'

export interface LogEntry {
  readonly id: number
  readonly time: string
  readonly name: string
  /** JSON with Dates as ISO strings (the runtime callbacks receive Date objects). */
  readonly payload: string
}

const maxEntries = 200

function toJson(value: unknown): string {
  return JSON.stringify(
    value,
    (_key, entry: unknown) => (entry instanceof Date ? entry.toISOString() : entry),
    2,
  )
}

/** A bounded callback log (newest first). */
export function useCallbackLog(): {
  readonly entries: readonly LogEntry[]
  readonly log: (name: string, payload: unknown) => void
  readonly clear: () => void
} {
  const [entries, setEntries] = useState<readonly LogEntry[]>([])
  const log = useCallback((name: string, payload: unknown) => {
    setEntries((previous) => {
      const entry = {
        id: (previous[0]?.id ?? 0) + 1,
        time: new Date().toLocaleTimeString(),
        name,
        payload: toJson(payload),
      }
      return [entry, ...previous].slice(0, maxEntries)
    })
  }, [])
  const clear = useCallback(() => {
    setEntries([])
  }, [])
  return { entries, log, clear }
}
