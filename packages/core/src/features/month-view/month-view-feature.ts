import {
  CalendarConfigurationError,
  instantFromDate,
  type CalendarDate,
} from '@day-kit/date-engine'
import { defineFeature } from '../../calendar/define-feature'
import { decorateDay } from '../../models/day-cell'
import { stepMonths, validatePositiveInteger } from '../../models/view-steps'
import { getWeekdayHeaders } from '../../models/weekday-headers'
import type { CalendarContext, CalendarViewDefinition } from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type { MonthModel, WeekNumbering, WeekRow } from '../../types/model-types'
import {
  buildMonthStructure,
  getMonthGrid,
  getMonthPeriod,
  validateFixedWeeks,
  type MonthGridOptions,
  type MonthStructure,
} from './month-structure'

export interface MonthViewOptions {
  /** `true`: at least 6 week rows; a number: at least that many. Months are never truncated. */
  readonly fixedWeeks?: boolean | number | undefined
  /**
   * Whether outside-month days count as rendered (visible and fetch ranges).
   * Cells for outside days are always present for grid alignment (`isOutsideMonth`). Default: true.
   */
  readonly showOutsideDays?: boolean | undefined
  /** Default: `'none'`. */
  readonly weekNumbering?: WeekNumbering | undefined
  /** Consecutive months shown in the month view (multi-month pickers). Default: 1. */
  readonly numberOfMonths?: number | undefined
  /** Months moved by next()/previous() in the month view. Default: 1. */
  readonly monthStep?: number | undefined
}

export interface MonthViewModel {
  readonly view: 'month'
  readonly months: readonly MonthModel[]
}

export interface MonthViewApi {
  /** The month containing the active date. */
  readonly getMonthModel: () => MonthModel
  readonly getMonthModels: () => readonly MonthModel[]
  /**
   * The month `offset` months after the month containing `origin` (negative: before), without
   * changing the state. Random access for virtualized or infinitely scrolling month lists: keep
   * `origin` fixed (e.g. today) and map list indexes to offsets. Decorated with the current
   * selection, bounds and today, like the month view's models.
   */
  readonly getMonthModelAt: (origin: Date, offset: number) => MonthModel
  /** How many months the month containing `date` is after the one containing `origin`. */
  readonly getMonthOffset: (origin: Date, date: Date) => number
}

export type MonthViewFeatureTypes = StaticFeatureTypes<{
  options: MonthViewOptions
  api: MonthViewApi
  views: 'month'
  viewModel: MonthViewModel
}>

type MonthContext = CalendarContext<MonthViewOptions>

function gridOptions(context: MonthContext): MonthGridOptions {
  const options = context.getOptions()
  return { fixedWeeks: options.fixedWeeks ?? false, weekNumbering: options.weekNumbering ?? 'none' }
}

function getStructure(context: MonthContext, monthStart: CalendarDate): MonthStructure {
  const settings = context.getSettings()
  const grid = gridOptions(context)
  return context.memo(
    `month-structure:${context.engine.toKey(monthStart)}`,
    [
      settings.calendarSystem,
      settings.adjustmentsKey,
      settings.timeZone,
      settings.weekStartsOn,
      settings.minimalDaysInFirstWeek,
      grid.fixedWeeks,
      grid.weekNumbering,
    ],
    () => buildMonthStructure(context, monthStart, grid),
  )
}

function decorateMonth(context: MonthContext, structure: MonthStructure): MonthModel {
  const settings = context.getSettings()
  const todayKey = context.engine.toKey(context.getToday())
  return context.memo(
    `month-model:${structure.id}`,
    [structure, settings, todayKey, ...context.selection.getDecorationDependencies()],
    () => {
      const weeks: WeekRow[] = structure.weeks.map((week) => {
        const row: WeekRow = {
          id: `${structure.id}/week:${week.startKey}`,
          start: context.getDayDate(week.start).date,
          end: context.getDayDate(week.end).date,
          days: week.days.map((day) => decorateDay(context, day, structure.id, { todayKey })),
        }
        return week.weekNumber === undefined ? row : { ...row, weekNumber: week.weekNumber }
      })
      const { fields } = structure
      const model: MonthModel = {
        id: structure.id,
        calendarSystem: fields.calendarSystem,
        start: context.getDayDate(structure.period.start).date,
        end: context.getDayDate(structure.period.end).date,
        year: fields.year,
        month: fields.month,
        monthCode: fields.monthCode,
        isLeapMonth: fields.monthCode.endsWith('L'),
        ...(fields.era === undefined ? {} : { era: fields.era }),
        ...(fields.eraYear === undefined ? {} : { eraYear: fields.eraYear }),
        daysInMonth: fields.daysInMonth,
        monthsInYear: fields.monthsInYear,
        label: context.formatDate(structure.period.start, { year: 'numeric', month: 'long' }),
        monthLabel: context.formatDate(structure.period.start, { month: 'long' }),
        secondaryLabels: settings.secondaryCalendars.map((secondary) => {
          const { engine } = context
          const last = engine.add(structure.period.end, { days: -1 })
          // withCalendar applies the calendar's dayAdjustment (adjusted engine).
          return context.formatDateRange(
            engine.withCalendar(structure.period.start, secondary.calendarSystem),
            engine.withCalendar(last, secondary.calendarSystem),
            { month: 'long', year: 'numeric' },
            secondary,
          )
        }),
        weekdays: getWeekdayHeaders(context),
        weeks,
      }
      return model
    },
  )
}

/**
 * The month model of the month starting at `monthStart`, using the month view's grid options.
 * Shared with features that declare a dependency on `monthViewFeature` (e.g. the year view).
 */
export function buildMonthModel(context: CalendarContext, monthStart: CalendarDate): MonthModel {
  const monthContext: MonthContext = context
  return decorateMonth(monthContext, getStructure(monthContext, monthStart))
}

/** The first day of the month containing `date`, in the configured calendar and time zone. */
function monthStartOf(context: MonthContext, date: Date): CalendarDate {
  const { timeZone, calendarSystem } = context.getSettings()
  const day = context.engine.toCalendarDate(instantFromDate(date, 'date'), timeZone, calendarSystem)
  return getMonthPeriod(context, day).start
}

function getMonthModelAt(context: MonthContext, origin: Date, offset: number): MonthModel {
  if (!Number.isInteger(offset)) throw new RangeError(`offset must be an integer, got ${offset}.`)
  const start = context.engine.add(monthStartOf(context, origin), { months: offset })
  return decorateMonth(context, getStructure(context, start))
}

function getMonthStarts(context: MonthContext, anchor: CalendarDate): readonly CalendarDate[] {
  const count = context.getOptions().numberOfMonths ?? 1
  const first = getMonthPeriod(context, anchor).start
  return Array.from({ length: count }, (_, index) => context.engine.add(first, { months: index }))
}

function getMonthModels(context: MonthContext): readonly MonthModel[] {
  const models = getMonthStarts(context, context.getAnchor()).map((start) =>
    decorateMonth(context, getStructure(context, start)),
  )
  // Each month is memoized; keep the array itself stable while every month is unchanged.
  return context.memo('month-models', models, () => models)
}

const monthView: CalendarViewDefinition<MonthViewModel, MonthViewOptions> = {
  id: 'month',
  getPeriod(context, anchor) {
    const starts = getMonthStarts(context, anchor)
    const first = starts[0] ?? anchor
    const last = starts[starts.length - 1] ?? first
    return { start: first, end: context.engine.add(last, { months: 1 }) }
  },
  getRenderedRange(context, anchor) {
    const starts = getMonthStarts(context, anchor)
    const first = starts[0] ?? anchor
    const last = starts[starts.length - 1] ?? first
    if (context.getOptions().showOutsideDays === false) {
      return { start: first, end: context.engine.add(last, { months: 1 }) }
    }
    const grid = gridOptions(context)
    return {
      start: getMonthGrid(context, first, grid).start,
      end: getMonthGrid(context, last, grid).end,
    }
  },
  navigate: (context, request) => stepMonths(context, request, context.getOptions().monthStep ?? 1),
  getModel: (context) => ({ view: 'month', months: getMonthModels(context) }),
}

/** The month view: calendar-specific month grids for date pickers and event calendars. */
export const monthViewFeature: CalendarFeature<MonthViewFeatureTypes> =
  defineFeature<MonthViewFeatureTypes>({
    name: 'month-view',
    views: [monthView],
    validateOptions(options) {
      validateFixedWeeks(options.fixedWeeks)
      validatePositiveInteger(options.monthStep, 'monthStep')
      validatePositiveInteger(options.numberOfMonths, 'numberOfMonths')
    },
    createApi: (context) => ({
      getMonthModel() {
        const [model] = getMonthModels(context)
        if (model === undefined) throw new CalendarConfigurationError('No month model available.')
        return model
      },
      getMonthModels: () => getMonthModels(context),
      getMonthModelAt: (origin, offset) => getMonthModelAt(context, origin, offset),
      getMonthOffset: (origin, date) =>
        context.engine.until(monthStartOf(context, origin), monthStartOf(context, date), 'months'),
    }),
  })
