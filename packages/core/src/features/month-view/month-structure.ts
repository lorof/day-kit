import {
  CalendarConfigurationError,
  type CalendarDate,
  type CalendarDateFields,
} from '@day-kit/date-engine'
import { createDayStructure, type DayStructure } from '../../models/day-cell'
import { computeWeekNumber } from '../../models/week-number'
import type { CalendarContext, CalendarDateRange } from '../../types/context-types'
import type { WeekNumber, WeekNumbering } from '../../types/model-types'

export interface MonthGridOptions {
  /** `true`: at least 6 rows; a number: at least that many rows. Never truncates the month. */
  readonly fixedWeeks: boolean | number
  readonly weekNumbering: WeekNumbering
}

export interface WeekStructure {
  readonly start: CalendarDate
  readonly end: CalendarDate
  readonly startKey: string
  readonly days: readonly DayStructure[]
  readonly weekNumber: WeekNumber | undefined
}

export interface MonthStructure {
  readonly id: string
  readonly period: CalendarDateRange
  readonly grid: CalendarDateRange
  readonly fields: CalendarDateFields
  readonly weeks: readonly WeekStructure[]
}

const defaultFixedWeekCount = 6

export function validateFixedWeeks(value: boolean | number | undefined): void {
  if (typeof value === 'number' && (!Number.isInteger(value) || value < 1)) {
    throw new CalendarConfigurationError('fixedWeeks must be a boolean or a positive integer.')
  }
}

function minimumWeekCount(fixedWeeks: boolean | number): number {
  if (fixedWeeks === true) return defaultFixedWeekCount
  if (typeof fixedWeeks === 'number') return fixedWeeks
  return 0
}

/** The calendar month containing `anchor`, using real calendar-specific boundaries. */
export function getMonthPeriod(context: CalendarContext, anchor: CalendarDate): CalendarDateRange {
  const period = context.engine.getPeriod(anchor, 'month')
  return { start: period.start, end: period.end }
}

/** The civil days rendered by the month grid of `monthStart` (full weeks). */
export function getMonthGrid(
  context: CalendarContext,
  monthStart: CalendarDate,
  options: MonthGridOptions,
): CalendarDateRange {
  const { engine } = context
  const { weekStartsOn } = context.getSettings()
  const monthEnd = engine.add(monthStart, { months: 1 })
  const gridStart = engine.startOfWeek(monthStart, weekStartsOn)
  const { daysInWeek } = engine.getDateFields(monthStart)
  const neededWeeks = Math.ceil(engine.until(gridStart, monthEnd, 'days') / daysInWeek)
  const minimumWeeks = minimumWeekCount(options.fixedWeeks)
  const weekCount = Math.max(neededWeeks, minimumWeeks)
  return { start: gridStart, end: engine.add(gridStart, { days: weekCount * daysInWeek }) }
}

/** Builds the structural month grid: no labels, no today, no constraints (design decision: memoization). */
export function buildMonthStructure(
  context: CalendarContext,
  monthStart: CalendarDate,
  options: MonthGridOptions,
): MonthStructure {
  const { engine } = context
  const settings = context.getSettings()
  const period = getMonthPeriod(context, monthStart)
  const grid = getMonthGrid(context, period.start, options)
  const fields = engine.getDateFields(period.start)
  const id = `month:${engine.toKey(period.start)}`

  const weeks: WeekStructure[] = []
  let day = grid.start
  while (engine.compare(day, grid.end) < 0) {
    const weekStart = day
    const days: DayStructure[] = []
    for (let index = 0; index < fields.daysInWeek; index++) {
      const isOutsideMonth =
        engine.compare(day, period.start) < 0 || engine.compare(day, period.end) >= 0
      days.push(createDayStructure(context, day, isOutsideMonth))
      day = engine.add(day, { days: 1 })
    }
    weeks.push({
      start: weekStart,
      end: day,
      startKey: engine.toKey(weekStart),
      days,
      weekNumber: computeWeekNumber(
        engine,
        options.weekNumbering,
        days.map((entry) => entry.day),
        settings,
      ),
    })
  }
  return { id, period, grid, fields, weeks }
}
