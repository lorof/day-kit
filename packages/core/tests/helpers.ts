import { createTemporalDateEngine } from '../src/temporal'
import type { Clock, DateEngine } from '../src/index'

export const engine: DateEngine = createTemporalDateEngine()

export function fixedClock(iso: string): Clock {
  const time = new Date(iso).getTime()
  return { now: () => new Date(time) }
}

export function iso(date: Date): string {
  return date.toISOString()
}

/** ISO calendar date of a Date's civil day in a time zone (test helper, not library logic). */
export function civilDay(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    calendar: 'iso8601',
  }).format(date)
}
