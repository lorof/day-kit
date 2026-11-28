import type { CalendarSystem } from '../contracts/calendar-system'
import type {
  CalendarDateFormatOptions,
  CalendarDateFormatter,
  CalendarDateFormatterOptions,
  InstantFormatter,
  InstantFormatterOptions,
  ResolvedFormatInfo,
} from '../contracts/date-formatter'
import type { CalendarDate, IsoDateFields } from '../contracts/date-types'
import { FormattingNotSupportedError } from '../contracts/errors'
import { hasUnexpectedTimeParts, withoutDateStyle } from './date-style-fallback'

/** The subset of a date engine that Intl-based formatting depends on. */
export interface IntlFormattingHost {
  readonly name: string
  readonly requireCalendarSystem: (calendarSystem: string) => CalendarSystem
  readonly canonicalizeTimeZone: (timeZone: string) => string
  readonly toIsoDate: (date: CalendarDate) => IsoDateFields
}

export interface IntlFormatters {
  readonly createCalendarDateFormatter: (
    options: CalendarDateFormatterOptions,
  ) => CalendarDateFormatter
  readonly createInstantFormatter: (options: InstantFormatterOptions) => InstantFormatter
  readonly isFormattingSupported: (calendarSystem: CalendarSystem) => boolean
}

const maxCachedFormatters = 256
/** A fixed date used to validate formatter patterns. */
const probeDate = new Date(Date.UTC(2024, 0, 15, 12))

/**
 * Noon UTC of an ISO date. Formatting a calendar date at noon UTC with `timeZone: 'UTC'`
 * makes labels independent of the configured time zone, including skipped civil days.
 */
function isoNoonUtc(iso: IsoDateFields): Date {
  const date = new Date(0)
  date.setUTCFullYear(iso.year, iso.month - 1, iso.day)
  date.setUTCHours(12, 0, 0, 0)
  return date
}

function stableKey(value: object): string {
  const entries = Object.entries(value).sort(([a], [b]) => a.localeCompare(b, 'en'))
  return JSON.stringify(entries)
}

/**
 * Creates cached Intl formatters bound to an engine.
 * Throws `FormattingNotSupportedError` when Intl cannot format the requested calendar:
 * labels of another calendar are never shown as if they belonged to it.
 */
export function createIntlFormatters(host: IntlFormattingHost): IntlFormatters {
  const cache = new Map<string, Intl.DateTimeFormat>()
  const support = new Map<CalendarSystem, boolean>()

  function getDateTimeFormat(
    locale: string | undefined,
    options: Intl.DateTimeFormatOptions & { calendar: CalendarSystem; timeZone: string },
  ): Intl.DateTimeFormat {
    const key = `${locale ?? ''}|${stableKey(options)}`
    const cached = cache.get(key)
    if (cached !== undefined) return cached
    const format = new Intl.DateTimeFormat(locale, options)
    const resolvedCalendar = format.resolvedOptions().calendar
    if (resolvedCalendar !== options.calendar) {
      throw new FormattingNotSupportedError(
        `Intl.DateTimeFormat in this runtime cannot format the "${options.calendar}" calendar ` +
          `(it resolved to "${resolvedCalendar}").`,
      )
    }
    if (cache.size >= maxCachedFormatters) cache.clear()
    cache.set(key, format)
    return format
  }

  function resolvedInfo(
    format: Intl.DateTimeFormat,
    calendarSystem: CalendarSystem,
  ): ResolvedFormatInfo {
    const resolved = format.resolvedOptions()
    return { locale: resolved.locale, calendarSystem, numberingSystem: resolved.numberingSystem }
  }

  return {
    isFormattingSupported(calendarSystem) {
      const known = support.get(calendarSystem)
      if (known !== undefined) return known
      const supported =
        new Intl.DateTimeFormat('en', { calendar: calendarSystem }).resolvedOptions().calendar ===
        calendarSystem
      support.set(calendarSystem, supported)
      return supported
    },

    createCalendarDateFormatter(options) {
      const calendarSystem = host.requireCalendarSystem(options.calendarSystem)
      const create = (format: CalendarDateFormatOptions) =>
        getDateTimeFormat(options.locale, { ...format, calendar: calendarSystem, timeZone: 'UTC' })
      let format = create(options.format)
      if (hasUnexpectedTimeParts(format.formatToParts(probeDate))) {
        // The runtime lacks this style pattern for the locale and calendar: use components.
        format = create(withoutDateStyle(options.format))
        if (hasUnexpectedTimeParts(format.formatToParts(probeDate))) {
          throw new FormattingNotSupportedError(
            `Intl.DateTimeFormat in this runtime cannot format "${calendarSystem}" dates for ` +
              `locale "${options.locale ?? 'default'}" with ${JSON.stringify(options.format)}.`,
          )
        }
      }
      return {
        resolved: resolvedInfo(format, calendarSystem),
        format: (date) => format.format(isoNoonUtc(host.toIsoDate(date))),
        formatToParts: (date) => format.formatToParts(isoNoonUtc(host.toIsoDate(date))),
        formatRange: (start, end) =>
          format.formatRange(isoNoonUtc(host.toIsoDate(start)), isoNoonUtc(host.toIsoDate(end))),
      }
    },

    createInstantFormatter(options) {
      const calendarSystem = host.requireCalendarSystem(options.calendarSystem)
      const timeZone = host.canonicalizeTimeZone(options.timeZone)
      const format = getDateTimeFormat(options.locale, {
        ...options.format,
        calendar: calendarSystem,
        timeZone,
      })
      return {
        resolved: resolvedInfo(format, calendarSystem),
        format: (instant) => format.format(instant),
        formatToParts: (instant) => format.formatToParts(instant),
        formatRange: (start, end) => format.formatRange(start, end),
      }
    },
  }
}
