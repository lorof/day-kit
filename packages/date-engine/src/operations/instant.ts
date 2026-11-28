import type { Instant } from '../contracts/date-types'
import { DateRangeError, InvalidDateError } from '../contracts/errors'

/** The largest absolute epoch-millisecond value representable by `Date`. */
export const maxEpochMilliseconds = 8.64e15

export function isValidDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime())
}

/**
 * Converts a native Date into an instant. Never mutates or retains the Date.
 * Throws `InvalidDateError` for non-Date values and Invalid Date.
 */
export function instantFromDate(date: Date, label = 'Date'): Instant {
  if (!isValidDate(date)) throw new InvalidDateError(label)
  return date.getTime() as Instant
}

/** Validates epoch milliseconds and brands them as an instant. */
export function instantFromEpochMilliseconds(epochMilliseconds: number): Instant {
  if (!Number.isInteger(epochMilliseconds)) {
    throw new DateRangeError(
      `Epoch milliseconds must be an integer, received ${String(epochMilliseconds)}.`,
    )
  }
  if (Math.abs(epochMilliseconds) > maxEpochMilliseconds) {
    throw new DateRangeError(
      `Epoch milliseconds ${epochMilliseconds} is outside the supported range.`,
    )
  }
  return epochMilliseconds as Instant
}

/** Creates a new Date for an instant. Each call returns a fresh object. */
export function dateFromInstant(instant: Instant): Date {
  return new Date(instant)
}

/** Adds elapsed (not wall-clock) milliseconds. */
export function addMilliseconds(instant: Instant, milliseconds: number): Instant {
  return instantFromEpochMilliseconds(instant + milliseconds)
}

export function compareInstants(a: Instant, b: Instant): -1 | 0 | 1 {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}
