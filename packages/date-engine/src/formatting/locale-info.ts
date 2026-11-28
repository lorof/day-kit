import type { Weekday } from '../contracts/date-types'

export interface LocaleWeekInfo {
  readonly firstDay: Weekday
  readonly weekend: readonly Weekday[]
  /** Minimal days in the first week; undefined when the runtime does not provide it. */
  readonly minimalDays?: number
}

export type TextDirection = 'ltr' | 'rtl'

interface RawWeekInfo {
  readonly firstDay: number
  readonly weekend: readonly number[]
  readonly minimalDays?: number
}

/** `Intl.Locale` with week and text info, which TypeScript's standard library does not declare yet. */
interface LocaleWithInfo {
  readonly baseName: string
  getWeekInfo?: () => RawWeekInfo
  weekInfo?: RawWeekInfo
  getTextInfo?: () => { direction?: string }
  textInfo?: { direction?: string }
}

/** Converts Intl/ISO weekday numbering (1 = Monday … 7 = Sunday) to the public convention. */
export function weekdayFromIsoNumber(isoWeekday: number): Weekday {
  switch (isoWeekday) {
    case 7:
      return 0
    case 1:
      return 1
    case 2:
      return 2
    case 3:
      return 3
    case 4:
      return 4
    case 5:
      return 5
    case 6:
      return 6
    default:
      throw new RangeError(`Invalid ISO weekday number: ${isoWeekday}`)
  }
}

function localeInfo(locale: string): LocaleWithInfo {
  return new Intl.Locale(locale)
}

/**
 * Week conventions of a locale from `Intl.Locale` week info.
 * Returns undefined when the runtime does not expose week info; callers choose an explicit fallback.
 */
export function getLocaleWeekInfo(locale: string): LocaleWeekInfo | undefined {
  const info = localeInfo(locale)
  const raw = info.getWeekInfo?.() ?? info.weekInfo
  if (raw === undefined) return undefined
  const base = {
    firstDay: weekdayFromIsoNumber(raw.firstDay),
    weekend: raw.weekend.map(weekdayFromIsoNumber),
  }
  return raw.minimalDays === undefined ? base : { ...base, minimalDays: raw.minimalDays }
}

/** Text direction of a locale, or undefined when the runtime does not expose it. */
export function getLocaleTextDirection(locale: string): TextDirection | undefined {
  const info = localeInfo(locale)
  const direction = (info.getTextInfo?.() ?? info.textInfo)?.direction
  return direction === 'rtl' || direction === 'ltr' ? direction : undefined
}
