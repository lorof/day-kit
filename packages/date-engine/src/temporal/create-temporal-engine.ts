import type { Temporal } from 'temporal-polyfill/implementation'
import {
  isKnownCalendarSystem,
  knownCalendarSystems,
  type CalendarSystem,
} from '../contracts/calendar-system'
import type { DateEngine } from '../contracts/date-engine'
import type {
  CalendarDate,
  CalendarDateFields,
  CalendarPeriod,
  Instant,
  LocalDateTime,
  Overflow,
  Weekday,
} from '../contracts/date-types'
import {
  AmbiguousLocalTimeError,
  CalendarSystemNotSupportedError,
  DateRangeError,
  InvalidCalendarFieldsError,
  InvalidTimeZoneError,
  NonexistentLocalTimeError,
} from '../contracts/errors'
import { createIntlFormatters } from '../formatting/intl-formatters'
import { weekdayFromIsoNumber } from '../formatting/locale-info'
import { instantFromEpochMilliseconds, maxEpochMilliseconds } from '../operations/instant'

/** The Temporal namespace shape shared by polyfill entrypoints and native Temporal. */
export type TemporalNamespace = typeof Temporal

export interface TemporalEngineConfig {
  readonly name: string
  readonly Temporal: TemporalNamespace
}

const maxTransitionsPerQuery = 10_000

// Opaque handle conversion. This is the only place where handles meet Temporal objects.
function toDateHandle(date: Temporal.PlainDate): CalendarDate {
  return date as unknown as CalendarDate
}

function fromDateHandle(date: CalendarDate): Temporal.PlainDate {
  return date as unknown as Temporal.PlainDate
}

function toLocalHandle(local: Temporal.PlainDateTime): LocalDateTime {
  return local as unknown as LocalDateTime
}

function fromLocalHandle(local: LocalDateTime): Temporal.PlainDateTime {
  return local as unknown as Temporal.PlainDateTime
}

function sign(value: number): -1 | 0 | 1 {
  if (value < 0) return -1
  if (value > 0) return 1
  return 0
}

function isRangeError(error: unknown): error is RangeError {
  return error instanceof RangeError
}

/**
 * Creates a `DateEngine` backed by a Temporal namespace.
 * Used with `temporal-polyfill/full/implementation` and `temporal-polyfill/implementation`;
 * the conformance suite also runs it against native Temporal to prepare the migration.
 */
export function createTemporalEngine(config: TemporalEngineConfig): DateEngine {
  const { Temporal: T, name } = config
  let supported: readonly CalendarSystem[] | undefined
  let supportedSet: ReadonlySet<string> | undefined
  const canonicalTimeZones = new Map<string, string>()

  function probeCalendarSystems(): readonly CalendarSystem[] {
    const result: CalendarSystem[] = []
    const reference = T.PlainDate.from({ year: 2000, month: 1, day: 1 })
    for (const calendarSystem of knownCalendarSystems) {
      try {
        const converted = reference.withCalendar(calendarSystem)
        // Read a calendar-specific field so that lazily loaded calendar data is exercised.
        if (converted.monthCode.length > 0 && converted.calendarId === calendarSystem) {
          result.push(calendarSystem)
        }
      } catch (error) {
        if (!isRangeError(error)) throw error
      }
    }
    return result
  }

  function getSupported(): readonly CalendarSystem[] {
    supported ??= probeCalendarSystems()
    return supported
  }

  function isSupported(calendarSystem: string): calendarSystem is CalendarSystem {
    supportedSet ??= new Set(getSupported())
    return supportedSet.has(calendarSystem)
  }

  function requireCalendarSystem(calendarSystem: string): CalendarSystem {
    if (isSupported(calendarSystem)) return calendarSystem
    throw new CalendarSystemNotSupportedError(calendarSystem, name, getSupported())
  }

  function canonicalizeTimeZone(timeZone: string): string {
    const cached = canonicalTimeZones.get(timeZone)
    if (cached !== undefined) return cached
    try {
      const canonical = T.Instant.fromEpochMilliseconds(0).toZonedDateTimeISO(timeZone).timeZoneId
      canonicalTimeZones.set(timeZone, canonical)
      return canonical
    } catch (error) {
      throw new InvalidTimeZoneError(timeZone, { cause: error })
    }
  }

  function zoned(instant: Instant, timeZone: string): Temporal.ZonedDateTime {
    try {
      return T.Instant.fromEpochMilliseconds(instant).toZonedDateTimeISO(timeZone)
    } catch (error) {
      if (isRangeError(error)) {
        canonicalizeTimeZone(timeZone)
        throw new DateRangeError(`Instant ${instant} is outside the supported range.`, {
          cause: error,
        })
      }
      throw error
    }
  }

  function toInstant(epochMilliseconds: number): Instant {
    return instantFromEpochMilliseconds(epochMilliseconds)
  }

  function guardRange<T>(operation: string, compute: () => T): T {
    try {
      return compute()
    } catch (error) {
      if (isRangeError(error)) {
        throw new DateRangeError(`${operation} produced a date outside the supported range.`, {
          cause: error,
        })
      }
      throw error
    }
  }

  function guardFields<T>(compute: () => T): T {
    try {
      return compute()
    } catch (error) {
      if (isRangeError(error) || error instanceof TypeError) {
        throw new InvalidCalendarFieldsError(error.message, { cause: error })
      }
      throw error
    }
  }

  function calendarOf(date: Temporal.PlainDate): CalendarSystem {
    const id = date.calendarId
    if (isKnownCalendarSystem(id)) return id
    throw new CalendarSystemNotSupportedError(id, name, getSupported())
  }

  function startOfWeek(date: Temporal.PlainDate, weekStartsOn: Weekday): Temporal.PlainDate {
    const daysInWeek = date.daysInWeek
    const dayOfWeek = weekdayFromIsoNumber(date.dayOfWeek)
    const offset = (dayOfWeek - weekStartsOn + daysInWeek) % daysInWeek
    return guardRange('startOfWeek', () => date.subtract({ days: offset }))
  }

  function startOfMonth(date: Temporal.PlainDate): Temporal.PlainDate {
    return date.with({ day: 1 })
  }

  function startOfYear(date: Temporal.PlainDate): Temporal.PlainDate {
    return date.with({ month: 1, day: 1 })
  }

  function period(
    unit: CalendarPeriod['unit'],
    start: Temporal.PlainDate,
    end: Temporal.PlainDate,
  ): CalendarPeriod {
    return { unit, start: toDateHandle(start), end: toDateHandle(end) }
  }

  const formatters = createIntlFormatters({
    name,
    requireCalendarSystem,
    canonicalizeTimeZone,
    toIsoDate: (date) => {
      const plain = fromDateHandle(date).withCalendar('iso8601')
      return { year: plain.year, month: plain.month, day: plain.day }
    },
  })

  const engine: DateEngine = {
    name,

    getSupportedCalendarSystems: getSupported,
    isCalendarSystemSupported: isSupported,
    requireCalendarSystem,
    isFormattingSupported: (calendarSystem) =>
      isSupported(calendarSystem) && formatters.isFormattingSupported(calendarSystem),
    canonicalizeTimeZone,

    now: () => toInstant(T.Now.instant().epochMilliseconds),

    toCalendarDate(instant, timeZone, calendarSystem) {
      const calendar = requireCalendarSystem(calendarSystem)
      return toDateHandle(zoned(instant, timeZone).toPlainDate().withCalendar(calendar))
    },

    getDayStart(date, timeZone) {
      const plain = fromDateHandle(date)
      const start = guardRange('getDayStart', () => plain.toZonedDateTime({ timeZone }))
      const startDate = start.toPlainDate()
      return {
        instant: toInstant(start.epochMilliseconds),
        isSkipped: !startDate.equals(plain),
      }
    },

    toZonedFields(instant, timeZone, calendarSystem) {
      const calendar = requireCalendarSystem(calendarSystem)
      const value = zoned(instant, timeZone).withCalendar(calendar)
      return {
        date: toDateHandle(value.toPlainDate()),
        time: {
          hour: value.hour,
          minute: value.minute,
          second: value.second,
          millisecond: value.millisecond,
        },
        offsetMilliseconds: value.offsetNanoseconds / 1e6,
      }
    },

    getOffsetMilliseconds: (instant, timeZone) => zoned(instant, timeZone).offsetNanoseconds / 1e6,

    createDate(input, calendarSystem, overflow: Overflow = 'reject') {
      const calendar = requireCalendarSystem(calendarSystem)
      return toDateHandle(guardFields(() => T.PlainDate.from({ ...input, calendar }, { overflow })))
    },

    fromIsoDate(iso, calendarSystem) {
      const calendar = requireCalendarSystem(calendarSystem)
      return toDateHandle(
        guardFields(() =>
          T.PlainDate.from(
            { year: iso.year, month: iso.month, day: iso.day },
            { overflow: 'reject' },
          ).withCalendar(calendar),
        ),
      )
    },

    toIsoDate(date) {
      const plain = fromDateHandle(date).withCalendar('iso8601')
      return { year: plain.year, month: plain.month, day: plain.day }
    },

    withCalendar: (date, calendarSystem) =>
      toDateHandle(fromDateHandle(date).withCalendar(requireCalendarSystem(calendarSystem))),

    getCalendarSystem: (date) => calendarOf(fromDateHandle(date)),

    toKey(date) {
      const plain = fromDateHandle(date)
      return `${plain.calendarId}:${plain.toString({ calendarName: 'never' })}`
    },

    getDateFields(date) {
      const plain = fromDateHandle(date)
      const fields: CalendarDateFields = {
        calendarSystem: calendarOf(plain),
        year: plain.year,
        month: plain.month,
        monthCode: plain.monthCode,
        day: plain.day,
        dayOfWeek: weekdayFromIsoNumber(plain.dayOfWeek),
        dayOfYear: plain.dayOfYear,
        daysInWeek: plain.daysInWeek,
        daysInMonth: plain.daysInMonth,
        daysInYear: plain.daysInYear,
        monthsInYear: plain.monthsInYear,
        inLeapYear: plain.inLeapYear,
        ...(plain.era === undefined ? {} : { era: plain.era }),
        ...(plain.eraYear === undefined ? {} : { eraYear: plain.eraYear }),
        ...(plain.weekOfYear === undefined ? {} : { weekOfYear: plain.weekOfYear }),
        ...(plain.yearOfWeek === undefined ? {} : { yearOfWeek: plain.yearOfWeek }),
      }
      return fields
    },

    getIsoWeek(date) {
      const iso = fromDateHandle(date).withCalendar('iso8601')
      const { weekOfYear, yearOfWeek } = iso
      if (weekOfYear === undefined || yearOfWeek === undefined) {
        throw new DateRangeError(`ISO week is not defined for ${iso.toString()}.`)
      }
      return { week: weekOfYear, year: yearOfWeek }
    },

    add: (date, duration, overflow: Overflow = 'constrain') =>
      toDateHandle(guardRange('add', () => fromDateHandle(date).add(duration, { overflow }))),

    with: (date, change, overflow: Overflow = 'constrain') =>
      toDateHandle(guardFields(() => fromDateHandle(date).with(change, { overflow }))),

    until(from, to, unit) {
      const duration = fromDateHandle(from).until(fromDateHandle(to), { largestUnit: unit })
      const byUnit = { days: duration.days, months: duration.months, years: duration.years }
      return byUnit[unit]
    },

    compare: (a, b) => sign(T.PlainDate.compare(fromDateHandle(a), fromDateHandle(b))),
    equals: (a, b) => fromDateHandle(a).equals(fromDateHandle(b)),

    startOfWeek: (date, weekStartsOn) =>
      toDateHandle(startOfWeek(fromDateHandle(date), weekStartsOn)),
    startOfMonth: (date) => toDateHandle(startOfMonth(fromDateHandle(date))),
    startOfYear: (date) => toDateHandle(startOfYear(fromDateHandle(date))),

    getPeriod(date, unit) {
      const plain = fromDateHandle(date)
      if (unit === 'day') {
        return period(
          unit,
          plain,
          guardRange('getPeriod', () => plain.add({ days: 1 })),
        )
      }
      if (unit === 'month') {
        const start = startOfMonth(plain)
        return period(
          unit,
          start,
          guardRange('getPeriod', () => start.add({ months: 1 })),
        )
      }
      const start = startOfYear(plain)
      return period(
        unit,
        start,
        guardRange('getPeriod', () => start.add({ years: 1 })),
      )
    },

    getWeekPeriod(date, weekStartsOn) {
      const start = startOfWeek(fromDateHandle(date), weekStartsOn)
      return period(
        'week',
        start,
        guardRange('getWeekPeriod', () => start.add({ days: start.daysInWeek })),
      )
    },

    getMonthsOfYear(date) {
      const first = startOfYear(fromDateHandle(date))
      const nextYear = guardRange('getMonthsOfYear', () => first.add({ years: 1 }))
      const months: CalendarDate[] = []
      for (
        let month = first;
        T.PlainDate.compare(month, nextYear) < 0;
        month = month.add({ months: 1 })
      ) {
        months.push(toDateHandle(month))
      }
      return months
    },

    createLocalDateTime: (date, time) =>
      toLocalHandle(guardFields(() => fromDateHandle(date).toPlainDateTime(time))),

    resolveLocalDateTime(local, timeZone) {
      const plain = fromLocalHandle(local)
      const earlier = guardRange('resolveLocalDateTime', () =>
        plain.toZonedDateTime(timeZone, { disambiguation: 'earlier' }),
      )
      const later = guardRange('resolveLocalDateTime', () =>
        plain.toZonedDateTime(timeZone, { disambiguation: 'later' }),
      )
      if (earlier.epochMilliseconds === later.epochMilliseconds) {
        return { kind: 'unique', instant: toInstant(earlier.epochMilliseconds) }
      }
      const kind = earlier.toPlainDateTime().equals(plain) ? 'repeated' : 'nonexistent'
      return {
        kind,
        earlier: toInstant(earlier.epochMilliseconds),
        later: toInstant(later.epochMilliseconds),
      }
    },

    toInstant(local, timeZone, disambiguation) {
      if (disambiguation === 'reject') {
        const resolution = engine.resolveLocalDateTime(local, timeZone)
        const label = fromLocalHandle(local).toString({ calendarName: 'never' })
        if (resolution.kind === 'nonexistent') {
          throw new NonexistentLocalTimeError(`${label} does not exist in ${timeZone}.`)
        }
        if (resolution.kind === 'repeated') {
          throw new AmbiguousLocalTimeError(`${label} occurs twice in ${timeZone}.`)
        }
        return resolution.instant
      }
      const resolved = guardRange('toInstant', () =>
        fromLocalHandle(local).toZonedDateTime(timeZone, { disambiguation }),
      )
      return toInstant(resolved.epochMilliseconds)
    },

    getTimeZoneTransitions(timeZone, start, end) {
      const transitions: Instant[] = []
      if (end <= start) return transitions
      // Start one millisecond early so that a transition exactly at `start` is included.
      let cursor = zoned(toInstant(Math.max(start - 1, -maxEpochMilliseconds)), timeZone)
      while (transitions.length < maxTransitionsPerQuery) {
        const next = cursor.getTimeZoneTransition('next')
        if (next === null || next.epochMilliseconds >= end) break
        if (next.epochMilliseconds >= start) transitions.push(toInstant(next.epochMilliseconds))
        cursor = next
      }
      return transitions
    },

    createCalendarDateFormatter: formatters.createCalendarDateFormatter,
    createInstantFormatter: formatters.createInstantFormatter,
  }

  return engine
}
