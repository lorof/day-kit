import { CalendarConfigurationError, type CalendarDate, type Weekday } from '@day-kit/date-engine'
import { defineFeature } from '../../calendar/define-feature'
import { createDayStructure, decorateDay } from '../../models/day-cell'
import { stepDays } from '../../models/view-steps'
import { computeWeekNumber } from '../../models/week-number'
import type { CalendarContext, CalendarViewDefinition } from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type { WeekModel, WeekNumbering } from '../../types/model-types'

export interface WeekViewOptions {
  /** Weekdays shown in the week view, e.g. `[1, 2, 3, 4, 5]` for a workweek. Default: all. */
  readonly visibleWeekdays?: readonly Weekday[] | undefined
  /** Default: `'none'`. Shared with the month view. */
  readonly weekNumbering?: WeekNumbering | undefined
}

export interface WeekViewModel {
  readonly view: 'week'
  readonly week: WeekModel
}

export interface WeekViewApi {
  /** The week containing the active date, starting on `weekStartsOn`. */
  readonly getWeekModel: () => WeekModel
}

export type WeekViewFeatureTypes = StaticFeatureTypes<{
  options: WeekViewOptions
  api: WeekViewApi
  views: 'week'
  viewModel: WeekViewModel
}>

type WeekContext = CalendarContext<WeekViewOptions>

function weekPeriod(
  context: WeekContext,
  anchor: CalendarDate,
): { start: CalendarDate; end: CalendarDate } {
  const period = context.engine.getWeekPeriod(anchor, context.getSettings().weekStartsOn)
  return { start: period.start, end: period.end }
}

function getWeekModel(context: WeekContext): WeekModel {
  const { engine } = context
  const settings = context.getSettings()
  const options = context.getOptions()
  const period = weekPeriod(context, context.getAnchor())
  const todayKey = engine.toKey(context.getToday())
  return context.memo(
    'week-model',
    [
      engine.toKey(period.start),
      settings,
      options.visibleWeekdays,
      options.weekNumbering,
      todayKey,
      ...context.selection.getDecorationDependencies(),
    ],
    () => {
      const id = `week:${engine.toKey(period.start)}`
      const allDays: CalendarDate[] = []
      for (
        let day = period.start;
        engine.compare(day, period.end) < 0;
        day = engine.add(day, { days: 1 })
      ) {
        allDays.push(day)
      }
      const visible = options.visibleWeekdays
      const days = allDays.filter(
        (day) => visible === undefined || visible.includes(engine.getDateFields(day).dayOfWeek),
      )
      const first = days[0] ?? period.start
      const last = days[days.length - 1] ?? period.start
      const weekNumber = computeWeekNumber(
        engine,
        options.weekNumbering ?? 'none',
        allDays,
        settings,
      )
      const model: WeekModel = {
        id,
        start: context.getDayDate(period.start).date,
        end: context.getDayDate(period.end).date,
        label: context.formatDateRange(first, last, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }),
        days: days.map((day) =>
          decorateDay(context, createDayStructure(context, day, false), id, { todayKey }),
        ),
      }
      return weekNumber === undefined ? model : { ...model, weekNumber }
    },
  )
}

const weekView: CalendarViewDefinition<WeekViewModel, WeekViewOptions> = {
  id: 'week',
  getPeriod: weekPeriod,
  navigate: (context, request) =>
    stepDays(context, request, context.engine.getDateFields(request.anchor).daysInWeek),
  getModel: (context) => ({ view: 'week', week: getWeekModel(context) }),
}

/** A week starting on `weekStartsOn`, optionally limited to some weekdays (workweek). */
export const weekViewFeature: CalendarFeature<WeekViewFeatureTypes> =
  defineFeature<WeekViewFeatureTypes>({
    name: 'week-view',
    views: [weekView],
    validateOptions(options) {
      const visible = options.visibleWeekdays
      if (visible === undefined) return
      if (visible.length === 0)
        throw new CalendarConfigurationError('visibleWeekdays must not be empty.')
      if (visible.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
        throw new CalendarConfigurationError('visibleWeekdays must contain weekdays from 0 to 6.')
      }
    },
    createApi: (context) => ({ getWeekModel: () => getWeekModel(context) }),
  })
