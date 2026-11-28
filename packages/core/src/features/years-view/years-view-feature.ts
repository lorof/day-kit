import type { CalendarDate } from '@day-kit/date-engine'
import { defineFeature } from '../../calendar/define-feature'
import { decoratePeriodCell } from '../../models/period-cell'
import { stepYears, validatePositiveInteger } from '../../models/view-steps'
import { getYearEras } from '../../models/year-info'
import type {
  CalendarContext,
  CalendarDateRange,
  CalendarViewDefinition,
} from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type { YearCell } from '../../types/model-types'

export interface YearsViewOptions {
  /** Consecutive years shown. Default: 12. */
  readonly yearCount?: number | undefined
  /** Years moved by next()/previous(). Default: `yearCount`. */
  readonly yearStep?: number | undefined
}

export interface YearsViewModel {
  readonly view: 'years'
  /** Localized label of the range, e.g. "2016 – 2027". */
  readonly label: string
  readonly years: readonly YearCell[]
}

export interface YearsViewApi {
  readonly getYearsModel: () => YearsViewModel
}

export type YearsViewFeatureTypes = StaticFeatureTypes<{
  options: YearsViewOptions
  api: YearsViewApi
  views: 'years'
  viewModel: YearsViewModel
}>

type YearsContext = CalendarContext<YearsViewOptions>

const defaultYearCount = 12

/**
 * The page of years containing `anchor`. Pages are aligned to multiples of `yearCount` in the
 * calendar's own year numbering (e.g. 2016–2027, or 5784–5795 in Hebrew).
 */
function getYearsPeriod(context: YearsContext, anchor: CalendarDate): CalendarDateRange {
  const { engine } = context
  const count = context.getOptions().yearCount ?? defaultYearCount
  const yearStart = engine.startOfYear(anchor)
  const { year } = engine.getDateFields(yearStart)
  const offset = ((year % count) + count) % count
  const start = engine.add(yearStart, { years: -offset })
  return { start, end: engine.add(start, { years: count }) }
}

function getModel(context: YearsContext): YearsViewModel {
  const { engine } = context
  const period = getYearsPeriod(context, context.getAnchor())
  const todayKey = engine.toKey(context.getToday())
  return context.memo(
    'years-model',
    [
      engine.toKey(period.start),
      engine.toKey(period.end),
      context.getSettings(),
      todayKey,
      ...context.selection.getDecorationDependencies(),
    ],
    () => {
      const years: YearCell[] = []
      for (let start = period.start; engine.compare(start, period.end) < 0;) {
        const end = engine.add(start, { years: 1 })
        const fields = engine.getDateFields(start)
        years.push({
          ...decoratePeriodCell(context, {
            id: `year:${engine.toKey(start)}`,
            start,
            end,
            unit: 'year',
            label: context.formatDate(start, { year: 'numeric' }),
            todayKey,
          }),
          year: fields.year,
          ...(fields.era === undefined ? {} : { era: fields.era }),
          ...(fields.eraYear === undefined ? {} : { eraYear: fields.eraYear }),
          eras: getYearEras(context, start),
          monthsInYear: fields.monthsInYear,
          inLeapYear: fields.inLeapYear,
        })
        start = end
      }
      const last = engine.add(period.end, { days: -1 })
      return {
        view: 'years',
        label: context.formatDateRange(period.start, last, { year: 'numeric' }),
        years,
      }
    },
  )
}

const yearsView: CalendarViewDefinition<YearsViewModel, YearsViewOptions> = {
  id: 'years',
  getPeriod: getYearsPeriod,
  navigate: (context, request) => {
    const options = context.getOptions()
    return stepYears(context, request, options.yearStep ?? options.yearCount ?? defaultYearCount)
  },
  getModel,
}

/** A configurable range of consecutive calendar years, for year pickers. */
export const yearsViewFeature: CalendarFeature<YearsViewFeatureTypes> =
  defineFeature<YearsViewFeatureTypes>({
    name: 'years-view',
    views: [yearsView],
    validateOptions(options) {
      validatePositiveInteger(options.yearCount, 'yearCount')
      validatePositiveInteger(options.yearStep, 'yearStep')
    },
    createApi: (context) => ({ getYearsModel: () => getModel(context) }),
  })
