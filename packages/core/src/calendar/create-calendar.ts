import {
  CalendarConfigurationError,
  instantFromDate,
  type CalendarDate,
  type InstantFormatter,
} from '@day-kit/date-engine'
import { createCalendarStore, type AnyStateSlice, type PublicState } from '../state/calendar-store'
import { createSelection, type SelectionRuntime } from '../selection/create-selection'
import { emptySelection, rangePreviewSlice, selectionSlice } from '../selection/selection-model'
import type {
  Calendar,
  CalendarCoreApi,
  CalendarCoreOptions,
  CalendarOptions,
  CalendarParams,
  SetOptionsBehavior,
  StateSubscribe,
} from '../types/calendar-types'
import type { CalendarContext, CalendarViewDefinition, SliceContext } from '../types/context-types'
import type { AnyCalendarFeature } from '../types/feature-types'
import type { LocalizationInfo, VisibleRange, WeekdayHeader } from '../types/model-types'
import type { SelectionMode } from '../types/selection-types'
import type { CalendarSettings } from '../types/settings-types'
import type { Updater } from '../types/utility-types'
import { getWeekdayHeaders } from '../models/weekday-headers'
import { createKeyedMemo, createMemo } from '../utils/memo'
import { createViewSlice, dateSlice } from './core-slices'
import { createCalendarContext } from './create-context'
import { createNavigation, requireView } from './navigation'
import { createAdjustedEngine } from './adjusted-engine'
import { calendarOptionsKey, resolveSettings } from './settings'

type AnyOptions = CalendarCoreOptions<PublicState, string, SelectionMode> & {
  readonly features: readonly AnyCalendarFeature[]
} & Readonly<Record<string, unknown>>

function resolveUpdater<T>(updater: Updater<T>, previous: T): T {
  return typeof updater === 'function' ? (updater as (previous: T) => T)(previous) : updater
}

function sameFeatures(a: readonly AnyCalendarFeature[], b: readonly AnyCalendarFeature[]): boolean {
  return a.length === b.length && a.every((feature, index) => feature === b[index])
}

function validateFeatures(features: readonly AnyCalendarFeature[]): void {
  const names = new Set<string>()
  for (const feature of features) {
    if (names.has(feature.name)) {
      throw new CalendarConfigurationError(`Feature "${feature.name}" is installed twice.`)
    }
    names.add(feature.name)
  }
  for (const feature of features) {
    for (const dependency of feature.dependencies ?? []) {
      if (!features.includes(dependency)) {
        throw new CalendarConfigurationError(
          `Feature "${feature.name}" requires feature "${dependency.name}". Add it to \`features\`.`,
        )
      }
    }
  }
}

function collectViews(
  features: readonly AnyCalendarFeature[],
): Map<string, CalendarViewDefinition> {
  const views = new Map<string, CalendarViewDefinition>()
  for (const feature of features) {
    for (const view of feature.views ?? []) {
      if (views.has(view.id)) {
        throw new CalendarConfigurationError(
          `View "${view.id}" is contributed by more than one feature.`,
        )
      }
      views.set(view.id, view)
    }
  }
  return views
}

/**
 * Creates a framework-independent calendar instance.
 *
 * Nothing is computed until a model or state is read. The instance identity is stable;
 * `features` and the engine kind are fixed for its lifetime.
 */
export function createCalendar<
  const TFeatures extends readonly AnyCalendarFeature[],
  const TMode extends SelectionMode = 'none',
>(
  initialOptions: CalendarOptions<TFeatures, CalendarParams<TMode>>,
): Calendar<TFeatures, CalendarParams<TMode>> {
  // The typed options are handled through a wide internal view; public types are restored on return.
  let options = initialOptions as unknown as AnyOptions
  const baseEngine = options.dateEngine
  const features = options.features
  validateFeatures(features)
  for (const feature of features) feature.validateOptions?.(options)

  const views = collectViews(features)
  const viewIds = [...views.keys()]
  const memo = createKeyedMemo()

  const getResolvedSettings = createMemo(
    () =>
      [
        calendarOptionsKey(options),
        options.locale,
        options.timeZone,
        options.weekStartsOn,
        options.weekendDays,
        options.minimalDaysInFirstWeek,
        options.minDate,
        options.maxDate,
        options.selectionMode,
        options.selectionGranularity,
        options.selectionRequired,
        options.minRangeLength,
        options.maxRangeLength,
        options.maxSelections,
        options.rangeDisabledPolicy,
      ] as const,
    () => resolveSettings(baseEngine, options),
  )
  // Everything below, including code that reads `settings.engine`, sees day adjustments (primary and
  // secondary calendars) through the engine.
  const engine = createAdjustedEngine(baseEngine, () => getResolvedSettings().adjustments)
  const getSettings = createMemo(
    () => [getResolvedSettings()] as const,
    ([settings]): CalendarSettings => ({ ...settings, engine }),
  )
  const getSliceContext = createMemo(
    () => [getSettings()] as const,
    ([settings]): SliceContext => ({ settings }),
  )

  const slices: AnyStateSlice[] = [
    dateSlice,
    createViewSlice(viewIds),
    selectionSlice,
    rangePreviewSlice,
  ]
  for (const feature of features) {
    for (const slice of feature.slices ?? []) slices.push(slice)
  }
  const sliceKeys = new Set<string>()
  for (const slice of slices) {
    if (sliceKeys.has(slice.key)) {
      throw new CalendarConfigurationError(`State slice "${slice.key}" is defined more than once.`)
    }
    sliceKeys.add(slice.key)
  }

  let lastVisibleRange: VisibleRange | undefined

  const store = createCalendarStore({
    slices,
    getContext: getSliceContext,
    getOptions: () => options,
    afterCommit: () => {
      reportVisibleRange()
    },
  })

  const featureApis = new Map<AnyCalendarFeature, object>()
  let selectionRuntime: SelectionRuntime | undefined
  function getSelectionRuntime(base: Omit<CalendarContext, 'selection'>): SelectionRuntime {
    selectionRuntime ??= createSelection(base, () => store.getState()['selection'], toDay)
    return selectionRuntime
  }

  const context: CalendarContext = createCalendarContext({
    engine,
    getOptions: () => options,
    getSettings,
    store,
    memo,
    createSelection: (base) => getSelectionRuntime(base).services,
    goToDay: (day) => {
      navigation.goToDay(day, 'go-to-date')
    },
    getVisibleRange: () => computeVisibleRange(),
    getFeatureApi: (feature) => {
      const api = featureApis.get(feature)
      if (api === undefined) {
        throw new CalendarConfigurationError(
          `Feature "${feature.name}" is not installed or has no API. Declare it in \`dependencies\`.`,
        )
      }
      return api
    },
  })
  const selectionApi = getSelectionRuntime(context).api

  const navigation = createNavigation(context, getActiveView)

  function getActiveView(): CalendarViewDefinition {
    return requireView(views, store.getSliceValue('view') as string)
  }

  function toDay(date: Date, label: string): CalendarDate {
    const { timeZone, calendarSystem } = getSettings()
    return engine.toCalendarDate(instantFromDate(date, label), timeZone, calendarSystem)
  }

  function computeVisibleRange(): VisibleRange {
    const view = getActiveView()
    const anchor = context.getAnchor()
    return memo.get('visible-range', [view, anchor, getSettings(), options], () => {
      const period = view.getPeriod(context, anchor)
      const rendered = view.getRenderedRange?.(context, anchor) ?? period
      const toRange = (range: { start: CalendarDate; end: CalendarDate }) => ({
        start: context.getDayDate(range.start).date,
        end: context.getDayDate(range.end).date,
      })
      const renderedRange = toRange(rendered)
      return { period: toRange(period), rendered: renderedRange, fetch: renderedRange }
    })
  }

  function rangeKey(range: VisibleRange): string {
    return [range.period, range.rendered, range.fetch]
      .map((value) => `${value.start.getTime()}-${value.end.getTime()}`)
      .join('|')
  }

  function reportVisibleRange(): void {
    const next = computeVisibleRange()
    const previous = lastVisibleRange
    lastVisibleRange = next
    if (previous !== undefined && rangeKey(previous) !== rangeKey(next)) {
      options.onVisibleRangeChange?.(next)
    }
  }

  let committedSliceContext = getSliceContext()

  function applyOptions(next: AnyOptions): void {
    if (!sameFeatures(next.features, features)) {
      throw new CalendarConfigurationError(
        '`features` cannot change after a calendar is created. Keep the array stable (e.g. module scope or useMemo).',
      )
    }
    if (next.dateEngine !== baseEngine && next.dateEngine.name !== baseEngine.name) {
      throw new CalendarConfigurationError(
        `The date engine cannot change after a calendar is created ("${baseEngine.name}" -> "${next.dateEngine.name}").`,
      )
    }
    for (const feature of features) feature.validateOptions?.(next)
    options = next
  }

  function commitOptions(): void {
    const previousContext = committedSliceContext
    committedSliceContext = getSliceContext()
    store.batch(() => {
      store.handleOptionsChange(previousContext)
      const { selectionMode } = committedSliceContext.settings
      if (previousContext.settings.selectionMode !== selectionMode) {
        store.update({ selection: emptySelection(selectionMode) }, 'selection-mode-change')
      }
    })
  }

  const subscribe: StateSubscribe<PublicState> = <TSelected>(
    selectorOrListener: ((state: PublicState) => TSelected) | (() => void),
    listener?: (selected: TSelected, previous: TSelected) => void,
    isEqual: (a: TSelected, b: TSelected) => boolean = Object.is,
  ): (() => void) => {
    if (listener === undefined) return store.subscribe(selectorOrListener as () => void)
    const selector = selectorOrListener as (state: PublicState) => TSelected
    let selected = selector(store.getState())
    return store.subscribe(() => {
      const next = selector(store.getState())
      if (isEqual(selected, next)) return
      const previous = selected
      selected = next
      listener(next, previous)
    })
  }

  const getWeekdays = (): readonly WeekdayHeader[] => getWeekdayHeaders(context)

  const instantFormatters = new Map<string, InstantFormatter>()

  const coreApi: CalendarCoreApi<AnyOptions, PublicState, string, object> = {
    getOptions: () => options,
    setOptions(updater: Updater<AnyOptions>, behavior?: SetOptionsBehavior) {
      applyOptions(resolveUpdater(updater, options))
      if (behavior?.notify !== false) commitOptions()
    },
    commitOptions,

    getState: () => store.getState(),
    setState(updater) {
      store.setPublicState(resolveUpdater(updater, store.getState()), 'set-state')
    },
    resetState: () => {
      store.reset()
    },
    subscribe,
    batch: (run) => store.batch(run),

    getDate: () => context.getDayDate(context.getAnchor()).date,
    goToDate(date) {
      navigation.goToDay(toDay(date, 'goToDate(date)'), 'go-to-date')
    },
    today() {
      navigation.goToDay(context.getToday(), 'today')
    },
    next: navigation.next,
    previous: navigation.previous,
    canNavigateNext: () => navigation.canNavigate(1),
    canNavigatePrevious: () => navigation.canNavigate(-1),
    getView: () => store.getSliceValue('view') as string,
    setView(view) {
      requireView(views, view)
      store.update({ view }, 'set-view')
    },
    getViews: () => viewIds,
    getVisibleRange: computeVisibleRange,
    getViewModel: () => getActiveView().getModel(context),

    getLocalization(): LocalizationInfo {
      const settings: CalendarSettings = getSettings()
      return memo.get('localization', [settings], () => ({
        locale: settings.locale,
        calendarSystem: settings.calendarSystem,
        timeZone: settings.timeZone,
        weekStartsOn: settings.weekStartsOn,
        weekendDays: settings.weekendDays,
        minimalDaysInFirstWeek: settings.minimalDaysInFirstWeek,
        direction: settings.direction,
      }))
    },
    getWeekdays,
    getToday: () => context.getDayDate(context.getToday()).date,
    getDateFields: (date) => engine.getDateFields(toDay(date, 'getDateFields(date)')),
    formatDate: (date, format) => context.formatDate(toDay(date, 'formatDate(date)'), format),
    formatDateTime(date, format) {
      const { locale, calendarSystem, timeZone } = getSettings()
      const key = `${locale}|${calendarSystem}|${timeZone}|${JSON.stringify(format)}`
      let formatter = instantFormatters.get(key)
      if (formatter === undefined) {
        formatter = engine.createInstantFormatter({ locale, calendarSystem, timeZone, format })
        instantFormatters.set(key, formatter)
      }
      return formatter.format(instantFromDate(date, 'formatDateTime(date)'))
    },
    getSupportedCalendarSystems: () => engine.getSupportedCalendarSystems(),
    isCalendarSystemSupported: (calendarSystem) => engine.isCalendarSystemSupported(calendarSystem),
    getFeatureNames: () => features.map((feature) => feature.name),
    refresh() {
      // "Today" is read from the clock on every model access; subscribers re-read models.
      store.notifySubscribers()
      reportVisibleRange()
    },
    destroy() {
      store.destroy()
    },
  }

  const instance: Record<string, unknown> = { ...coreApi, ...selectionApi }
  for (const feature of features) {
    const api = feature.createApi?.(context)
    if (api === undefined) continue
    featureApis.set(feature, api)
    for (const [key, value] of Object.entries(api)) {
      if (Object.hasOwn(instance, key)) {
        throw new CalendarConfigurationError(
          `Feature "${feature.name}" defines "${key}", which already exists on the calendar.`,
        )
      }
      instance[key] = value
    }
  }

  // Validate settings and initial state eagerly so configuration errors surface at creation.
  store.getState()
  lastVisibleRange = computeVisibleRange()

  return Object.freeze(instance) as unknown as Calendar<TFeatures, CalendarParams<TMode>>
}
