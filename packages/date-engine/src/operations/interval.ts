import type { Instant, InstantInterval } from '../contracts/date-types'
import { DateRangeError } from '../contracts/errors'

export function createInterval(start: Instant, end: Instant): InstantInterval {
  if (end < start) {
    throw new DateRangeError(`Interval end (${end}) is before its start (${start}).`)
  }
  return { start, end }
}

/** Elapsed milliseconds of a half-open interval. */
export function intervalDuration(interval: InstantInterval): number {
  return interval.end - interval.start
}

export function isEmptyInterval(interval: InstantInterval): boolean {
  return interval.end === interval.start
}

/**
 * Whether two half-open intervals share at least one instant.
 * Adjacent intervals (`a.end === b.start`) do not overlap.
 * A zero-duration interval overlaps an interval that contains its instant.
 */
export function intervalsOverlap(a: InstantInterval, b: InstantInterval): boolean {
  if (isEmptyInterval(a)) return intervalContains(b, a.start)
  if (isEmptyInterval(b)) return intervalContains(a, b.start)
  return a.start < b.end && b.start < a.end
}

/** The common part of two intervals, or `undefined` when they do not overlap. */
export function intersectIntervals(
  a: InstantInterval,
  b: InstantInterval,
): InstantInterval | undefined {
  if (!intervalsOverlap(a, b)) return undefined
  const start = a.start > b.start ? a.start : b.start
  const end = a.end < b.end ? a.end : b.end
  return { start, end: end < start ? start : end }
}

/** Whether `instant` lies in `[start, end)`. */
export function intervalContains(interval: InstantInterval, instant: Instant): boolean {
  return instant >= interval.start && instant < interval.end
}
