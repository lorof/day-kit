import {
  CalendarConfigurationError,
  getLocaleTextDirection,
  getLocaleWeekInfo,
  instantFromDate,
  type CalendarDate,
  type CalendarSystem,
  type DateEngine,
  type Weekday,
} from '@day-kit/date-engine'
import type { CalendarCoreOptions } from '../types/calendar-types'
import type {
  RangeDisabledPolicy,
  SelectionGranularity,
  SelectionMode,
} from '../types/selection-types'
import type { CalendarSettings, ResolvedSecondaryCalendar } from '../types/settings-types'

export const defaultCalendarSystem = 'gregory'
export const defaultLocale = 'en-US'
export const defaultTimeZone = 'UTC'
/** Used when the runtime has no locale week info (ISO-8601 convention). */
const fallbackWeekStartsOn: Weekday = 1
const fallbackWeekendDays: readonly Weekday[] = [6, 0]
const fallbackMinimalDays = 1

export type SettingsOptions = Pick<
  CalendarCoreOptions<unknown, string, SelectionMode>,
  | 'calendarSystem'
  | 'locale'
  | 'timeZone'
  | 'weekStartsOn'
  | 'weekendDays'
  | 'minimalDaysInFirstWeek'
  | 'minDate'
  | 'maxDate'
  | 'selectionMode'
  | 'selectionGranularity'
  | 'selectionRequired'
  | 'minRangeLength'
  | 'maxRangeLength'
  | 'maxSelections'
  | 'rangeDisabledPolicy'
  | 'secondaryCalendars'
>

const selectionModes: readonly SelectionMode[] = ['none', 'single', 'multiple', 'range']
const granularities: readonly SelectionGranularity[] = ['day', 'month', 'year']
const rangePolicies: readonly RangeDisabledPolicy[] = ['allow', 'reject', 'truncate']

function oneOf<T extends string>(
  value: T | undefined,
  allowed: readonly T[],
  fallback: T,
  label: string,
): T {
  if (value === undefined) return fallback
  if (!allowed.includes(value)) {
    throw new CalendarConfigurationError(
      `${label} must be one of ${allowed.join(', ')}; received "${value}".`,
    )
  }
  return value
}

function positiveInteger(value: number | undefined, label: string): number | undefined {
  if (value === undefined) return undefined
  if (!Number.isInteger(value) || value < 1) {
    throw new CalendarConfigurationError(`${label} must be a positive integer.`)
  }
  return value
}

function isWeekday(value: number): value is Weekday {
  return Number.isInteger(value) && value >= 0 && value <= 6
}

function toBoundDay(
  engine: DateEngine,
  date: Date | undefined,
  label: string,
  timeZone: string,
): CalendarDate | undefined {
  if (date === undefined) return undefined
  return engine.toCalendarDate(instantFromDate(date, label), timeZone, 'iso8601')
}

function integerAdjustment(value: number | undefined, calendarSystem: string): number {
  const adjustment = value ?? 0
  if (!Number.isInteger(adjustment)) {
    throw new CalendarConfigurationError(
      `dayAdjustment of "${calendarSystem}" must be an integer, received ${String(adjustment)}.`,
    )
  }
  return adjustment
}

function resolveSecondaryCalendars(
  engine: DateEngine,
  options: SettingsOptions,
  primary: string,
  locale: string,
): readonly ResolvedSecondaryCalendar[] {
  const seen = new Set<string>()
  return (options.secondaryCalendars ?? []).map((entry) => {
    const spec = typeof entry === 'string' ? { calendarSystem: entry } : entry
    const calendarSystem = engine.requireCalendarSystem(spec.calendarSystem)
    if (calendarSystem === primary) {
      throw new CalendarConfigurationError(
        `secondaryCalendars must not repeat the primary calendar system "${primary}".`,
      )
    }
    if (seen.has(calendarSystem)) {
      throw new CalendarConfigurationError(
        `secondaryCalendars lists "${calendarSystem}" more than once.`,
      )
    }
    seen.add(calendarSystem)
    const dayAdjustment = integerAdjustment(spec.dayAdjustment, calendarSystem)
    return { calendarSystem, locale: spec.locale ?? locale, dayAdjustment }
  })
}

/**
 * A stable dependency key for the calendar options that can be objects (`calendarSystem`,
 * `secondaryCalendars`), so an inline object or array does not recompute models every render.
 */
export function calendarOptionsKey(options: SettingsOptions): string {
  return JSON.stringify([options.calendarSystem ?? null, options.secondaryCalendars ?? []])
}

/** Resolves defaults and validates options that affect calendar arithmetic and localization. */
export function resolveSettings(engine: DateEngine, options: SettingsOptions): CalendarSettings {
  const primary =
    typeof options.calendarSystem === 'object'
      ? options.calendarSystem
      : { calendarSystem: options.calendarSystem ?? defaultCalendarSystem }
  const calendarSystem = engine.requireCalendarSystem(primary.calendarSystem)
  const dayAdjustment = integerAdjustment(primary.dayAdjustment, calendarSystem)
  const timeZone = engine.canonicalizeTimeZone(options.timeZone ?? defaultTimeZone)
  const locale = options.locale ?? defaultLocale
  const weekInfo = getLocaleWeekInfo(locale)

  const weekStartsOn = options.weekStartsOn ?? weekInfo?.firstDay ?? fallbackWeekStartsOn
  if (!isWeekday(weekStartsOn)) {
    throw new CalendarConfigurationError(
      `weekStartsOn must be an integer from 0 to 6, received ${String(weekStartsOn)}.`,
    )
  }
  const weekendDays = options.weekendDays ?? weekInfo?.weekend ?? fallbackWeekendDays
  for (const day of weekendDays) {
    if (!isWeekday(day)) throw new CalendarConfigurationError(`Invalid weekend day ${String(day)}.`)
  }
  const minimalDaysInFirstWeek =
    options.minimalDaysInFirstWeek ?? weekInfo?.minimalDays ?? fallbackMinimalDays
  if (
    !Number.isInteger(minimalDaysInFirstWeek) ||
    minimalDaysInFirstWeek < 1 ||
    minimalDaysInFirstWeek > 7
  ) {
    throw new CalendarConfigurationError('minimalDaysInFirstWeek must be an integer from 1 to 7.')
  }

  const minDay = toBoundDay(engine, options.minDate, 'minDate', timeZone)
  const maxDay = toBoundDay(engine, options.maxDate, 'maxDate', timeZone)
  if (minDay !== undefined && maxDay !== undefined && engine.compare(minDay, maxDay) > 0) {
    throw new CalendarConfigurationError('minDate must not be after maxDate.')
  }

  const minRangeLength = positiveInteger(options.minRangeLength, 'minRangeLength')
  const maxRangeLength = positiveInteger(options.maxRangeLength, 'maxRangeLength')
  if (
    minRangeLength !== undefined &&
    maxRangeLength !== undefined &&
    minRangeLength > maxRangeLength
  ) {
    throw new CalendarConfigurationError('minRangeLength must not exceed maxRangeLength.')
  }

  const secondaryCalendars = resolveSecondaryCalendars(engine, options, calendarSystem, locale)
  const adjustments: ReadonlyMap<CalendarSystem, number> = new Map(
    [{ calendarSystem, dayAdjustment }, ...secondaryCalendars]
      .filter((entry) => entry.dayAdjustment !== 0)
      .map((entry) => [entry.calendarSystem, entry.dayAdjustment] as const),
  )

  return {
    engine,
    calendarSystem,
    locale,
    timeZone,
    weekStartsOn,
    weekendDays,
    minimalDaysInFirstWeek,
    direction: getLocaleTextDirection(locale) ?? 'ltr',
    secondaryCalendars,
    dayAdjustment,
    adjustments,
    adjustmentsKey: JSON.stringify([...adjustments]),
    minDay,
    maxDay,
    selectionMode: oneOf(options.selectionMode, selectionModes, 'none', 'selectionMode'),
    selectionGranularity: oneOf(
      options.selectionGranularity,
      granularities,
      'day',
      'selectionGranularity',
    ),
    selectionRequired: options.selectionRequired ?? false,
    minRangeLength,
    maxRangeLength,
    maxSelections: positiveInteger(options.maxSelections, 'maxSelections'),
    rangeDisabledPolicy: oneOf(
      options.rangeDisabledPolicy,
      rangePolicies,
      'allow',
      'rangeDisabledPolicy',
    ),
  }
}
