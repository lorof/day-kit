import type { CalendarSystem } from './calendar-system'
import type { CalendarDate, Instant } from './date-types'

/** Intl options that describe a calendar date (no time, no time zone). */
export type CalendarDateFormatOptions = Pick<
  Intl.DateTimeFormatOptions,
  'era' | 'year' | 'month' | 'day' | 'weekday' | 'dateStyle' | 'numberingSystem'
>

/** Intl options for formatting an instant; calendar and time zone are configured separately. */
export type InstantFormatOptions = Omit<Intl.DateTimeFormatOptions, 'calendar' | 'timeZone'>

export interface CalendarDateFormatterOptions {
  readonly locale?: string
  readonly calendarSystem: CalendarSystem
  readonly format: CalendarDateFormatOptions
}

export interface InstantFormatterOptions {
  readonly locale?: string
  readonly calendarSystem: CalendarSystem
  readonly timeZone: string
  readonly format: InstantFormatOptions
}

export interface ResolvedFormatInfo {
  readonly locale: string
  readonly calendarSystem: CalendarSystem
  readonly numberingSystem: string
}

/** Formats calendar dates independently of any time zone. */
export interface CalendarDateFormatter {
  readonly resolved: ResolvedFormatInfo
  readonly format: (date: CalendarDate) => string
  readonly formatToParts: (date: CalendarDate) => Intl.DateTimeFormatPart[]
  /** Formats an inclusive range of calendar dates, e.g. "Mar 10 – 16, 2024". */
  readonly formatRange: (start: CalendarDate, end: CalendarDate) => string
}

/** Formats instants in a configured calendar system and time zone. */
export interface InstantFormatter {
  readonly resolved: ResolvedFormatInfo
  readonly format: (instant: Instant) => string
  readonly formatToParts: (instant: Instant) => Intl.DateTimeFormatPart[]
  readonly formatRange: (start: Instant, end: Instant) => string
}
