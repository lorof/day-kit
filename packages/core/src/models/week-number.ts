import type { CalendarDate, DateEngine, Weekday } from '@day-kit/date-engine'
import type { WeekNumber, WeekNumbering } from '../types/model-types'

export interface WeekNumberSettings {
  readonly weekStartsOn: Weekday
  readonly minimalDaysInFirstWeek: number
}

const thursday: Weekday = 4

/**
 * ISO-8601 week of a row: the ISO week containing the row's Thursday.
 * For Monday-first rows this is the row's own ISO week.
 */
function isoWeekNumber(engine: DateEngine, days: readonly CalendarDate[]): WeekNumber | undefined {
  const reference = days.find((day) => engine.getDateFields(day).dayOfWeek === thursday) ?? days[0]
  if (reference === undefined) return undefined
  const { week, year } = engine.getIsoWeek(reference)
  return { system: 'iso', week, year }
}

/**
 * Locale week numbering in the active calendar: a week belongs to the calendar year that contains
 * at least `minimalDaysInFirstWeek` of its days; week 1 is the first such week.
 */
function localeWeekNumber(
  engine: DateEngine,
  weekStart: CalendarDate,
  settings: WeekNumberSettings,
): WeekNumber {
  const { daysInWeek } = engine.getDateFields(weekStart)
  const decidingDay = engine.add(weekStart, { days: daysInWeek - settings.minimalDaysInFirstWeek })
  const { year } = engine.getDateFields(decidingDay)
  const firstWeekStart = engine.startOfWeek(
    engine.add(engine.startOfYear(decidingDay), { days: settings.minimalDaysInFirstWeek - 1 }),
    settings.weekStartsOn,
  )
  const week = engine.until(firstWeekStart, weekStart, 'days') / daysInWeek + 1
  return { system: 'locale', week, year }
}

export function computeWeekNumber(
  engine: DateEngine,
  numbering: WeekNumbering,
  days: readonly CalendarDate[],
  settings: WeekNumberSettings,
): WeekNumber | undefined {
  const first = days[0]
  if (numbering === 'none' || first === undefined) return undefined
  if (numbering === 'iso') return isoWeekNumber(engine, days)
  return localeWeekNumber(engine, engine.startOfWeek(first, settings.weekStartsOn), settings)
}
