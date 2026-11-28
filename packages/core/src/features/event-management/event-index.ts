import type { NormalizedEvent } from './normalize-events'

export interface EventIndex<TEvent> {
  /** Events intersecting `[start, end)`, in index order. */
  query(start: number, end: number): readonly NormalizedEvent<TEvent>[]
}

/**
 * Zero-duration events are indexed as `[t, t + 1 ms)`, so the same half-open test includes an
 * instant event exactly at a range start and excludes it at the range end.
 */
function queryEnd(event: NormalizedEvent<unknown>): number {
  return event.end === event.start ? event.start + 1 : event.end
}

function firstIndex(length: number, predicate: (index: number) => boolean): number {
  let low = 0
  let high = length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (predicate(middle)) high = middle
    else low = middle + 1
  }
  return low
}

/**
 * A sorted array with a running maximum of end instants: binary searches bound the candidates,
 * then a linear filter checks intersection. Kept simple until benchmarks justify more.
 */
export function createEventIndex<TEvent>(
  events: readonly NormalizedEvent<TEvent>[],
): EventIndex<TEvent> {
  const maxEnds: number[] = []
  let running = Number.NEGATIVE_INFINITY
  for (const event of events) {
    running = Math.max(running, queryEnd(event))
    maxEnds.push(running)
  }
  return {
    query(start, end) {
      if (end <= start) return []
      const high = firstIndex(events.length, (index) => (events[index]?.start ?? Infinity) >= end)
      const low = firstIndex(high, (index) => (maxEnds[index] ?? -Infinity) > start)
      const result: NormalizedEvent<TEvent>[] = []
      for (let index = low; index < high; index++) {
        const event = events[index]
        if (event !== undefined && queryEnd(event) > start) result.push(event)
      }
      return result
    },
  }
}
