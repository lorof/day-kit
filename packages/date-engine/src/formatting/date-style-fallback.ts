import type { CalendarDateFormatOptions } from '../contracts/date-formatter'

type DateStyle = NonNullable<Intl.DateTimeFormatOptions['dateStyle']>

/** Component options equivalent to each `dateStyle`, used when a runtime lacks the style pattern. */
const dateStyleComponents: Readonly<Record<DateStyle, Intl.DateTimeFormatOptions>> = {
  full: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' },
  long: { year: 'numeric', month: 'long', day: 'numeric' },
  medium: { year: 'numeric', month: 'short', day: 'numeric' },
  short: { year: 'numeric', month: 'numeric', day: 'numeric' },
}

const timePartTypes: ReadonlySet<string> = new Set(['hour', 'minute', 'second', 'dayPeriod'])

/**
 * Whether a date-only format produced time parts: the runtime fell back to a generic pattern
 * (observed in Chromium for `he` + `hebrew` + `dateStyle`, which prints "57870617 12:00 PM").
 */
export function hasUnexpectedTimeParts(parts: readonly Intl.DateTimeFormatPart[]): boolean {
  return parts.some((part) => timePartTypes.has(part.type))
}

/** Replaces `dateStyle` with equivalent component options; other options are kept. */
export function withoutDateStyle(options: CalendarDateFormatOptions): CalendarDateFormatOptions {
  const { dateStyle, ...rest } = options
  return dateStyle === undefined ? options : { ...dateStyleComponents[dateStyle], ...rest }
}
