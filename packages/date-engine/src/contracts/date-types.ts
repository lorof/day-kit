import type { CalendarSystem } from './calendar-system'

declare const instantBrand: unique symbol

/**
 * An absolute point in time as epoch milliseconds.
 * Instants are plain numbers at runtime: comparison and elapsed arithmetic are exact.
 */
export type Instant = number & { readonly [instantBrand]: 'Instant' }

declare const calendarDateBrand: unique symbol

/**
 * A date in a specific calendar system, without time or time zone.
 * Opaque: only the engine that created it can read or transform it.
 */
export interface CalendarDate {
  readonly [calendarDateBrand]: 'CalendarDate'
}

declare const localDateTimeBrand: unique symbol

/**
 * A wall-clock date and time in a specific calendar system, without a time zone.
 * Opaque: only the engine that created it can read or transform it.
 */
export interface LocalDateTime {
  readonly [localDateTimeBrand]: 'LocalDateTime'
}

/** Day of week: 0 = Sunday … 6 = Saturday (same as `Date#getDay`). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** How out-of-range calendar fields are handled. */
export type Overflow = 'constrain' | 'reject'

/** How a wall-clock time is mapped to an instant around time-zone transitions. */
export type Disambiguation = 'compatible' | 'earlier' | 'later' | 'reject'

/** A calendar (not elapsed) duration. */
export interface CalendarDuration {
  readonly years?: number
  readonly months?: number
  readonly weeks?: number
  readonly days?: number
}

export type CalendarPeriodUnit = 'day' | 'week' | 'month' | 'year'

/** A half-open calendar period `[start, end)`. */
export interface CalendarPeriod {
  readonly unit: CalendarPeriodUnit
  readonly start: CalendarDate
  readonly end: CalendarDate
}

/** Calendar-specific metadata of a date. */
export interface CalendarDateFields {
  readonly calendarSystem: CalendarSystem
  readonly year: number
  /** Ordinal month within the year, starting at 1. Its meaning depends on the year (leap months). */
  readonly month: number
  /** Stable month identity within a calendar, e.g. `M05L` for Hebrew Adar I. */
  readonly monthCode: string
  readonly day: number
  readonly dayOfWeek: Weekday
  readonly dayOfYear: number
  readonly daysInWeek: number
  readonly daysInMonth: number
  readonly daysInYear: number
  readonly monthsInYear: number
  readonly inLeapYear: boolean
  readonly era?: string
  readonly eraYear?: number
  /** Calendar-specific week number. Undefined when the calendar defines none. */
  readonly weekOfYear?: number
  readonly yearOfWeek?: number
}

/** Fields accepted when constructing a calendar date. Validated by the engine. */
export interface CalendarDateInput {
  readonly year?: number
  readonly era?: string
  readonly eraYear?: number
  readonly month?: number
  readonly monthCode?: string
  readonly day: number
}

/** Changes applied to an existing calendar date. */
export interface CalendarDateChange {
  readonly year?: number
  readonly month?: number
  readonly monthCode?: string
  readonly day?: number
}

/** Proleptic ISO-8601 (Gregorian) date fields. */
export interface IsoDateFields {
  readonly year: number
  readonly month: number
  readonly day: number
}

export interface WallClockTime {
  readonly hour: number
  readonly minute: number
  readonly second: number
  readonly millisecond: number
}

/** The calendar date and wall-clock time of an instant in a time zone. */
export interface ZonedDateTimeFields {
  readonly date: CalendarDate
  readonly time: WallClockTime
  readonly offsetMilliseconds: number
}

/** The first instant of a civil day in a time zone. */
export interface DayStart {
  readonly instant: Instant
  /**
   * True when the civil day does not exist in the time zone (e.g. 2011-12-30 in Pacific/Apia).
   * `instant` is then the start of the next existing day.
   */
  readonly isSkipped: boolean
}

/** How a wall-clock time maps onto instants in a time zone. */
export type LocalTimeResolution =
  | { readonly kind: 'unique'; readonly instant: Instant }
  /** The wall-clock time occurs twice (e.g. when clocks are set back). */
  | { readonly kind: 'repeated'; readonly earlier: Instant; readonly later: Instant }
  /**
   * The wall-clock time does not exist (e.g. when clocks are set forward).
   * `earlier` / `later` are the instants the `earlier` / `later` disambiguation would choose.
   */
  | { readonly kind: 'nonexistent'; readonly earlier: Instant; readonly later: Instant }

/** A half-open instant interval `[start, end)`. */
export interface InstantInterval {
  readonly start: Instant
  readonly end: Instant
}
