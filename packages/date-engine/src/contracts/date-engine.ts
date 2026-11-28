import type { CalendarSystem } from './calendar-system'
import type {
  CalendarDateFormatter,
  CalendarDateFormatterOptions,
  InstantFormatter,
  InstantFormatterOptions,
} from './date-formatter'
import type {
  CalendarDate,
  CalendarDateChange,
  CalendarDateFields,
  CalendarDateInput,
  CalendarDuration,
  CalendarPeriod,
  DayStart,
  Disambiguation,
  Instant,
  IsoDateFields,
  LocalDateTime,
  LocalTimeResolution,
  Overflow,
  WallClockTime,
  Weekday,
  ZonedDateTimeFields,
} from './date-types'

export interface IsoWeek {
  readonly week: number
  readonly year: number
}

/**
 * The calendar arithmetic contract used by `@day-kit/core`.
 *
 * Every operation is pure. `CalendarDate` and `LocalDateTime` handles are opaque and
 * must only be passed back to the engine that created them.
 * Methods throw `CalendarError` subclasses; they never fall back to Gregorian arithmetic.
 */
export interface DateEngine {
  /** Implementation identifier, e.g. `temporal-polyfill/full`. */
  readonly name: string

  // Capabilities
  readonly getSupportedCalendarSystems: () => readonly CalendarSystem[]
  readonly isCalendarSystemSupported: (calendarSystem: string) => calendarSystem is CalendarSystem
  /** Returns the calendar system or throws `CalendarSystemNotSupportedError`. */
  readonly requireCalendarSystem: (calendarSystem: string) => CalendarSystem
  /** Whether the runtime can format this calendar with Intl consistently with the engine. */
  readonly isFormattingSupported: (calendarSystem: CalendarSystem) => boolean
  /** Returns the canonical IANA identifier or throws `InvalidTimeZoneError`. */
  readonly canonicalizeTimeZone: (timeZone: string) => string

  // Instants and civil days
  /** The current instant from the host clock. Core prefers its injectable clock. */
  readonly now: () => Instant
  /** The civil date that contains `instant` in `timeZone`. */
  readonly toCalendarDate: (
    instant: Instant,
    timeZone: string,
    calendarSystem: CalendarSystem,
  ) => CalendarDate
  /** The first instant of the civil day, with skipped-day detection. */
  readonly getDayStart: (date: CalendarDate, timeZone: string) => DayStart
  /** The calendar date and wall-clock time of an instant. */
  readonly toZonedFields: (
    instant: Instant,
    timeZone: string,
    calendarSystem: CalendarSystem,
  ) => ZonedDateTimeFields
  readonly getOffsetMilliseconds: (instant: Instant, timeZone: string) => number

  // Construction and conversion
  readonly createDate: (
    input: CalendarDateInput,
    calendarSystem: CalendarSystem,
    overflow?: Overflow,
  ) => CalendarDate
  readonly fromIsoDate: (iso: IsoDateFields, calendarSystem: CalendarSystem) => CalendarDate
  readonly toIsoDate: (date: CalendarDate) => IsoDateFields
  readonly withCalendar: (date: CalendarDate, calendarSystem: CalendarSystem) => CalendarDate
  readonly getCalendarSystem: (date: CalendarDate) => CalendarSystem
  /** Stable identity key including the calendar, e.g. `hebrew:2024-03-01` (ISO date). */
  readonly toKey: (date: CalendarDate) => string

  // Metadata
  readonly getDateFields: (date: CalendarDate) => CalendarDateFields
  /** ISO-8601 week (computed on the ISO calendar), explicitly ISO. */
  readonly getIsoWeek: (date: CalendarDate) => IsoWeek

  // Arithmetic and comparison
  readonly add: (
    date: CalendarDate,
    duration: CalendarDuration,
    overflow?: Overflow,
  ) => CalendarDate
  readonly with: (
    date: CalendarDate,
    change: CalendarDateChange,
    overflow?: Overflow,
  ) => CalendarDate
  /** Whole units from `from` to `to` (negative when `to` is earlier). Both must share a calendar for months/years. */
  readonly until: (
    from: CalendarDate,
    to: CalendarDate,
    unit: 'days' | 'months' | 'years',
  ) => number
  readonly compare: (a: CalendarDate, b: CalendarDate) => -1 | 0 | 1
  readonly equals: (a: CalendarDate, b: CalendarDate) => boolean

  // Calendar periods (half-open)
  readonly startOfWeek: (date: CalendarDate, weekStartsOn: Weekday) => CalendarDate
  readonly startOfMonth: (date: CalendarDate) => CalendarDate
  readonly startOfYear: (date: CalendarDate) => CalendarDate
  readonly getPeriod: (date: CalendarDate, unit: 'day' | 'month' | 'year') => CalendarPeriod
  readonly getWeekPeriod: (date: CalendarDate, weekStartsOn: Weekday) => CalendarPeriod
  /** First day of every month of the date's calendar year, traversing real month boundaries. */
  readonly getMonthsOfYear: (date: CalendarDate) => readonly CalendarDate[]

  // Wall-clock time
  readonly createLocalDateTime: (date: CalendarDate, time: Partial<WallClockTime>) => LocalDateTime
  readonly resolveLocalDateTime: (local: LocalDateTime, timeZone: string) => LocalTimeResolution
  /** Resolves a wall-clock time; `reject` throws on nonexistent or repeated times. */
  readonly toInstant: (
    local: LocalDateTime,
    timeZone: string,
    disambiguation: Disambiguation,
  ) => Instant
  /** Offset-transition instants in `[start, end)`. */
  readonly getTimeZoneTransitions: (
    timeZone: string,
    start: Instant,
    end: Instant,
  ) => readonly Instant[]

  // Formatting
  readonly createCalendarDateFormatter: (
    options: CalendarDateFormatterOptions,
  ) => CalendarDateFormatter
  readonly createInstantFormatter: (options: InstantFormatterOptions) => InstantFormatter
}
