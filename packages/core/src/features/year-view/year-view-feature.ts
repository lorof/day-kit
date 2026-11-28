import { defineFeature } from '../../calendar/define-feature'
import { stepYears } from '../../models/view-steps'
import { buildYearInfo } from '../../models/year-info'
import type { CalendarContext, CalendarViewDefinition } from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type { MonthModel, YearInfo } from '../../types/model-types'
import { buildMonthModel, monthViewFeature } from '../month-view/month-view-feature'

export interface YearViewModel {
  readonly view: 'year'
  readonly year: YearInfo
  /** A month grid for every month of the calendar year (12 or 13), in order. */
  readonly months: readonly MonthModel[]
}

export interface YearViewApi {
  readonly getYearModel: () => YearViewModel
}

export type YearViewFeatureTypes = StaticFeatureTypes<{
  api: YearViewApi
  views: 'year'
  viewModel: YearViewModel
}>

function getYearModel(context: CalendarContext): YearViewModel {
  const { engine } = context
  const yearStart = engine.startOfYear(context.getAnchor())
  // Month models are memoized individually; the year model is stable while all of them are.
  const months = engine.getMonthsOfYear(yearStart).map((start) => buildMonthModel(context, start))
  return context.memo(
    'year-model',
    [engine.toKey(yearStart), context.getSettings(), ...months],
    () => ({
      view: 'year',
      year: buildYearInfo(context, yearStart),
      months,
    }),
  )
}

const yearView: CalendarViewDefinition<YearViewModel> = {
  id: 'year',
  getPeriod: (context, anchor) => context.engine.getPeriod(anchor, 'year'),
  navigate: (context, request) => stepYears(context, request, 1),
  getModel: getYearModel,
}

/**
 * An annual overview: month grids for the whole calendar year. Requires `monthViewFeature`,
 * whose grid options (week numbers, fixed weeks, outside days) apply to every month.
 */
export const yearViewFeature: CalendarFeature<YearViewFeatureTypes> =
  defineFeature<YearViewFeatureTypes>({
    name: 'year-view',
    dependencies: [monthViewFeature],
    views: [yearView],
    createApi: (context) => ({ getYearModel: () => getYearModel(context) }),
  })
