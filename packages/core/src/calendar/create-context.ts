import {
  dateFromInstant,
  instantFromDate,
  type CalendarDate,
  type CalendarDateFormatOptions,
  type CalendarDateFormatter,
  type DateEngine,
  type Instant,
  type InstantFormatOptions,
  type InstantFormatter,
} from '@day-kit/date-engine'
import type { CalendarStore } from '../state/calendar-store'
import type { Clock } from '../types/clock'
import type {
  CalendarContext,
  DayDate,
  FormatTarget,
  SelectionServices,
} from '../types/context-types'
import type { AnyCalendarFeature } from '../types/feature-types'
import type { VisibleRange } from '../types/model-types'
import type { CalendarSettings } from '../types/settings-types'
import type { KeyedMemo } from '../utils/memo'
import { systemClock } from './core-slices'

const maxCachedDays = 4096

export interface ContextConfig {
  readonly engine: DateEngine
  readonly getOptions: () => Readonly<{ clock?: Clock | undefined }>
  readonly getSettings: () => CalendarSettings
  readonly store: CalendarStore
  readonly memo: KeyedMemo
  /** Navigation to a civil day, bound after navigation is created. */
  readonly goToDay: (day: CalendarDate) => void
  /** Visible ranges, bound after views are known. */
  readonly getVisibleRange: () => VisibleRange
  /** APIs of installed features, bound after they are created. */
  readonly getFeatureApi: (feature: AnyCalendarFeature) => object
  /** Creates selection services once the base context exists. */
  readonly createSelection: (context: Omit<CalendarContext, 'selection'>) => SelectionServices
}

/** Creates the services shared by core and features for one calendar instance. */
export function createCalendarContext(config: ContextConfig): CalendarContext {
  const { engine, getSettings, store, memo } = config
  const dayDates = new Map<string, DayDate>()
  const formatters = new Map<string, CalendarDateFormatter>()

  function getAnchor(): CalendarDate {
    const isoAnchor = store.getSliceValue('date') as CalendarDate
    const { calendarSystem, adjustmentsKey } = getSettings()
    return memo.get('anchor', [isoAnchor, calendarSystem, adjustmentsKey], () =>
      engine.withCalendar(isoAnchor, calendarSystem),
    )
  }

  function getToday(): CalendarDate {
    const { timeZone, calendarSystem } = getSettings()
    const now = instantFromDate((config.getOptions().clock ?? systemClock).now(), 'clock.now()')
    const isoToday = engine.toCalendarDate(now, timeZone, 'iso8601')
    const key = engine.toKey(isoToday)
    return memo.get('today', [key, calendarSystem, getSettings().adjustmentsKey], () =>
      engine.withCalendar(isoToday, calendarSystem),
    )
  }

  function getDayDate(day: CalendarDate): DayDate {
    const { timeZone } = getSettings()
    const key = `${timeZone}|${engine.toKey(day)}`
    const cached = dayDates.get(key)
    if (cached !== undefined) return cached
    const start = engine.getDayStart(day, timeZone)
    // Each civil day gets one shared Date per zone; internal code never reads it back (design decision: native Date ownership).
    const value: DayDate = { date: dateFromInstant(start.instant), isSkipped: start.isSkipped }
    if (dayDates.size >= maxCachedDays) dayDates.clear()
    dayDates.set(key, value)
    return value
  }

  function getFormatter(
    format: CalendarDateFormatOptions,
    as?: FormatTarget,
  ): CalendarDateFormatter {
    const { locale, calendarSystem } = as ?? getSettings()
    const key = `${locale}|${calendarSystem}|${JSON.stringify(format)}`
    let formatter = formatters.get(key)
    if (formatter === undefined) {
      formatter = engine.createCalendarDateFormatter({ locale, calendarSystem, format })
      formatters.set(key, formatter)
    }
    return formatter
  }

  const instantFormatters = new Map<string, InstantFormatter>()
  function formatInstant(instant: Instant, format: InstantFormatOptions): string {
    const { locale, calendarSystem, timeZone } = getSettings()
    const key = `${locale}|${calendarSystem}|${timeZone}|${JSON.stringify(format)}`
    let formatter = instantFormatters.get(key)
    if (formatter === undefined) {
      formatter = engine.createInstantFormatter({ locale, calendarSystem, timeZone, format })
      instantFormatters.set(key, formatter)
    }
    return formatter.format(instant)
  }

  let selection: SelectionServices | undefined
  const context: CalendarContext = {
    engine,
    getOptions: config.getOptions,
    getSettings,
    getAnchor,
    getToday,
    getDayDate,
    formatDate: (day, format, as) => getFormatter(format, as).format(day),
    formatInstant,
    formatDateRange: (start, end, format, as) => getFormatter(format, as).formatRange(start, end),
    goToDay: (day) => {
      config.goToDay(day)
    },
    getVisibleRange: () => config.getVisibleRange(),
    getFeatureApi: (feature) => config.getFeatureApi(feature),
    memo: (key, dependencies, compute) => memo.get(key, dependencies, compute),
    batch: (run) => store.batch(run),
    updateSlices: (changes, reason) => {
      store.update(changes, reason)
    },
    getSliceValue: (key) => store.getSliceValue(key),
    get selection(): SelectionServices {
      selection ??= config.createSelection(context)
      return selection
    },
  }
  return context
}
