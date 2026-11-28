/**
 * Calendar system identifiers known to the library (CLDR / Temporal identifiers).
 *
 * Whether a given identifier is usable depends on the configured date engine.
 * Use `engine.getSupportedCalendarSystems()` for the actual capabilities.
 */
export type CalendarSystem =
  | 'iso8601'
  | 'gregory'
  | 'buddhist'
  | 'chinese'
  | 'coptic'
  | 'dangi'
  | 'ethiopic'
  | 'ethioaa'
  | 'hebrew'
  | 'indian'
  | 'islamic-civil'
  | 'islamic-tbla'
  | 'islamic-umalqura'
  | 'japanese'
  | 'persian'
  | 'roc'

export const knownCalendarSystems: readonly CalendarSystem[] = [
  'iso8601',
  'gregory',
  'buddhist',
  'chinese',
  'coptic',
  'dangi',
  'ethiopic',
  'ethioaa',
  'hebrew',
  'indian',
  'islamic-civil',
  'islamic-tbla',
  'islamic-umalqura',
  'japanese',
  'persian',
  'roc',
]

const knownCalendarSystemSet: ReadonlySet<string> = new Set(knownCalendarSystems)

export function isKnownCalendarSystem(value: string): value is CalendarSystem {
  return knownCalendarSystemSet.has(value)
}
