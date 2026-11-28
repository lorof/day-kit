import type {
  CalendarDateFields,
  CalendarDateFormatOptions,
  CalendarSystem,
  DateEngine,
  InstantFormatOptions,
  Weekday,
} from '@day-kit/date-engine'
import type { Clock } from './clock'
import type {
  AnyCalendarFeature,
  CalendarTypeParams,
  FeatureApiOf,
  FeatureOptionsOf,
  FeatureStateOf,
  FeatureViewModelOf,
  FeatureViewsOf,
} from './feature-types'
import type { LocalizationInfo, VisibleRange, WeekdayHeader } from './model-types'
import type {
  SelectionApi,
  SelectionMode,
  SelectionOptions,
  SelectionState,
} from './selection-types'
import type { CalendarCoreState, StateChange } from './state-types'
import type { Updater } from './utility-types'

/** The primary calendar: an id, or an id with a day adjustment. */
export type CalendarSystemOption =
  | CalendarSystem
  | {
      readonly calendarSystem: CalendarSystem
      /**
       * Days to shift this calendar's dates by, e.g. `-1` when a Hijri month began a day later than
       * calculated (moon sighting). Months, grids, navigation and today follow. Default: 0.
       */
      readonly dayAdjustment?: number | undefined
    }

/** A secondary calendar shown next to the primary one: an id, or an id with its own settings. */
export type SecondaryCalendarOption =
  | CalendarSystem
  | {
      readonly calendarSystem: CalendarSystem
      /** Locale of this calendar's labels, e.g. `'zh-CN'` for "6日". Default: `locale`. */
      readonly locale?: string | undefined
      /**
       * Days to shift this calendar's date by, e.g. `-1` when a Hijri month began a day later than
       * calculated (moon sighting). Display only. Default: 0.
       */
      readonly dayAdjustment?: number | undefined
    }

export interface CalendarLocalizationOptions {
  /**
   * Calendar system used for all arithmetic and labels: an id, or `{ calendarSystem, dayAdjustment }`
   * like the entries of `secondaryCalendars`. Default: `'gregory'`.
   */
  readonly calendarSystem?: CalendarSystemOption | undefined
  /** BCP 47 locale for labels. Default: `'en-US'` (core never reads the host locale). */
  readonly locale?: string | undefined
  /** IANA time zone that interprets every Date. Default: `'UTC'` (core never reads the host zone). */
  readonly timeZone?: string | undefined
  /**
   * Calendar systems shown next to the primary one in every day cell (`day.secondary`) and month
   * (`secondaryLabels`), in this order. Display only. The engine must support them.
   */
  readonly secondaryCalendars?: readonly SecondaryCalendarOption[] | undefined
}

export interface CalendarCoreOptions<TState, TView extends string, TMode extends SelectionMode>
  extends CalendarLocalizationOptions, SelectionOptions<TMode> {
  /** Calendar arithmetic implementation. Create it once (module scope) and keep it stable. */
  readonly dateEngine: DateEngine
  /** Source of "now". Default: the system clock. */
  readonly clock?: Clock | undefined
  /** First day of the week (0 = Sunday). Default: from the locale, else Monday. */
  readonly weekStartsOn?: Weekday | undefined
  /** Weekend days. Default: from the locale, else Saturday and Sunday. */
  readonly weekendDays?: readonly Weekday[] | undefined
  /** Minimal days in the first week for locale week numbering. Default: from the locale, else 1. */
  readonly minimalDaysInFirstWeek?: number | undefined
  /** Earliest navigable date (its civil day is inclusive). */
  readonly minDate?: Date | undefined
  /** Latest navigable date (its civil day is inclusive). */
  readonly maxDate?: Date | undefined
  readonly initialState?: Partial<TState> | undefined
  /** Controlled state slices. Present slices always win over internal state. */
  readonly state?: Partial<TState> | undefined
  /** Called once per transaction with the proposed state. */
  readonly onStateChange?:
    ((state: TState, change: StateChange<keyof TState & string>) => void) | undefined
  readonly onDateChange?: ((date: Date, change: StateChange) => void) | undefined
  readonly onViewChange?: ((view: TView, change: StateChange) => void) | undefined
  /** Called when the visible range changes after a state or options change. */
  readonly onVisibleRangeChange?: ((range: VisibleRange) => void) | undefined
}

export type CalendarViewOf<
  TFeatures extends readonly AnyCalendarFeature[],
  TParams extends CalendarTypeParams,
> = FeatureViewsOf<TFeatures, TParams>

export type CalendarStateOf<
  TFeatures extends readonly AnyCalendarFeature[],
  TParams extends CalendarTypeParams,
> = CalendarCoreState<CalendarViewOf<TFeatures, TParams>> &
  SelectionState<TParams['selectionMode']> &
  FeatureStateOf<TFeatures, TParams>

export type CalendarOptions<
  TFeatures extends readonly AnyCalendarFeature[],
  TParams extends CalendarTypeParams = CalendarTypeParams,
> = CalendarCoreOptions<
  CalendarStateOf<TFeatures, TParams>,
  CalendarViewOf<TFeatures, TParams>,
  TParams['selectionMode']
> & {
  /** Features installed on the calendar. Fixed for the calendar's lifetime. */
  readonly features: TFeatures
} & FeatureOptionsOf<TFeatures, TParams>

export interface SetOptionsBehavior {
  /**
   * When false, options are replaced without notifying subscribers or running option-driven
   * transitions; call `commitOptions()` later. Used by framework adapters during render.
   */
  readonly notify?: boolean
}

export type StateSubscribe<TState> = {
  (listener: () => void): () => void
  <TSelected>(
    selector: (state: TState) => TSelected,
    listener: (selected: TSelected, previous: TSelected) => void,
    isEqual?: (a: TSelected, b: TSelected) => boolean,
  ): () => void
}

/** Methods available on every calendar instance. Safe to destructure. */
export interface CalendarCoreApi<TOptions, TState, TView extends string, TViewModel> {
  readonly getOptions: () => Readonly<TOptions>
  readonly setOptions: (updater: Updater<TOptions>, behavior?: SetOptionsBehavior) => void
  /** Runs option-driven transitions and notifications deferred by `setOptions(…, { notify: false })`. */
  readonly commitOptions: () => void

  readonly getState: () => TState
  readonly setState: (updater: Updater<TState>) => void
  readonly resetState: () => void
  readonly subscribe: StateSubscribe<TState>
  /** Groups updates: callbacks and notifications fire once at the end. */
  readonly batch: <T>(run: () => T) => T

  readonly getDate: () => Date
  readonly goToDate: (date: Date) => void
  readonly today: () => void
  readonly next: () => void
  readonly previous: () => void
  readonly canNavigateNext: () => boolean
  readonly canNavigatePrevious: () => boolean
  readonly getView: () => TView
  readonly setView: (view: TView) => void
  readonly getViews: () => readonly TView[]
  readonly getVisibleRange: () => VisibleRange
  readonly getViewModel: () => TViewModel

  readonly getLocalization: () => LocalizationInfo
  readonly getWeekdays: () => readonly WeekdayHeader[]
  /** Start of today's civil day in the configured time zone, from the clock. */
  readonly getToday: () => Date
  /** Calendar-specific fields of the civil day containing `date`. */
  readonly getDateFields: (date: Date) => CalendarDateFields
  /** Formats the civil day containing `date` in the configured calendar and locale. */
  readonly formatDate: (date: Date, format: CalendarDateFormatOptions) => string
  /** Formats the instant `date` in the configured calendar, locale and time zone. */
  readonly formatDateTime: (date: Date, format: InstantFormatOptions) => string
  readonly getSupportedCalendarSystems: () => readonly CalendarSystem[]
  readonly isCalendarSystemSupported: (calendarSystem: string) => calendarSystem is CalendarSystem
  readonly getFeatureNames: () => readonly string[]
  /** Re-reads the clock and notifies subscribers (e.g. after midnight). */
  readonly refresh: () => void
  /** Removes all subscribers. */
  readonly destroy: () => void
}

export type Calendar<
  TFeatures extends readonly AnyCalendarFeature[],
  TParams extends CalendarTypeParams = CalendarTypeParams,
> = CalendarCoreApi<
  CalendarOptions<TFeatures, TParams>,
  CalendarStateOf<TFeatures, TParams>,
  CalendarViewOf<TFeatures, TParams>,
  FeatureViewModelOf<TFeatures, TParams>
> &
  SelectionApi<TParams['selectionMode']> &
  FeatureApiOf<TFeatures, TParams>

/** Calendar type parameters for a given selection mode. */
export interface CalendarParams<TMode extends SelectionMode> extends CalendarTypeParams {
  readonly selectionMode: TMode
}
