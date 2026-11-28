import type { CalendarDate } from '@day-kit/date-engine'
import { defineFeature } from '../../calendar/define-feature'
import { decoratePeriodCell } from '../../models/period-cell'
import { stepYears } from '../../models/view-steps'
import { buildYearInfo } from '../../models/year-info'
import type { CalendarContext, CalendarViewDefinition } from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type { MonthCell, YearInfo } from '../../types/model-types'

export interface MonthPickerViewModel {
  readonly view: 'month-picker'
  readonly year: YearInfo
  /** Every month of the calendar year (12 or 13, leap months included). */
  readonly months: readonly MonthCell[]
}

export interface MonthPickerViewApi {
  readonly getMonthPickerModel: () => MonthPickerViewModel
}

export type MonthPickerViewFeatureTypes = StaticFeatureTypes<{
  api: MonthPickerViewApi
  views: 'month-picker'
  viewModel: MonthPickerViewModel
}>

/** Month cells of the calendar year containing `anchor`. */
export function buildMonthCells(
  context: CalendarContext,
  anchor: CalendarDate,
  todayKey: string,
): readonly MonthCell[] {
  const { engine } = context
  const months = engine.getMonthsOfYear(anchor)
  const yearEnd = engine.getPeriod(anchor, 'year').end
  return months.map((start, index): MonthCell => {
    const end = months[index + 1] ?? yearEnd
    const fields = engine.getDateFields(start)
    return {
      ...decoratePeriodCell(context, {
        id: `month:${engine.toKey(start)}`,
        start,
        end,
        unit: 'month',
        label: context.formatDate(start, { month: 'long' }),
        todayKey,
      }),
      year: fields.year,
      month: fields.month,
      monthCode: fields.monthCode,
      isLeapMonth: fields.monthCode.endsWith('L'),
      daysInMonth: fields.daysInMonth,
      shortLabel: context.formatDate(start, { month: 'short' }),
    }
  })
}

function getModel(context: CalendarContext): MonthPickerViewModel {
  const { engine } = context
  const anchor = context.getAnchor()
  const yearStart = engine.startOfYear(anchor)
  const todayKey = engine.toKey(context.getToday())
  return context.memo(
    'month-picker-model',
    [
      engine.toKey(yearStart),
      context.getSettings(),
      todayKey,
      ...context.selection.getDecorationDependencies(),
    ],
    () => ({
      view: 'month-picker',
      year: buildYearInfo(context, yearStart),
      months: buildMonthCells(context, yearStart, todayKey),
    }),
  )
}

const monthPickerView: CalendarViewDefinition<MonthPickerViewModel> = {
  id: 'month-picker',
  getPeriod: (context, anchor) => context.engine.getPeriod(anchor, 'year'),
  navigate: (context, request) => stepYears(context, request, 1),
  getModel,
}

/** All months of the calendar year, for month pickers. */
export const monthPickerViewFeature: CalendarFeature<MonthPickerViewFeatureTypes> =
  defineFeature<MonthPickerViewFeatureTypes>({
    name: 'month-picker-view',
    views: [monthPickerView],
    createApi: (context) => ({ getMonthPickerModel: () => getModel(context) }),
  })
