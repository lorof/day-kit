import type {
  CalendarSystem,
  CalendarDate,
  CalendarDateFormatOptions,
  DateEngine,
  Instant,
  InstantFormatOptions,
} from '@day-kit/date-engine'
import type {
  ApplyFeatureTypes,
  CalendarFeature,
  CalendarTypeParams,
  FeatureTypeLambda,
} from './feature-types'
import type { VisibleRange } from './model-types'
import type { CalendarSettings } from './settings-types'
import type { StateChange, StateChangeReason } from './state-types'

/** The civil day of a public `Date`. */
export interface DayDate {
  readonly date: Date
  readonly isSkipped: boolean
}

/** A half-open range of civil days `[start, end)` in engine handles. */
export interface CalendarDateRange {
  readonly start: CalendarDate
  readonly end: CalendarDate
}

/** Selection status of a rendered period. */
export interface SelectionFlags {
  readonly isSelected: boolean
  readonly isRangeStart: boolean
  readonly isRangeEnd: boolean
  readonly isInRange: boolean
  readonly isRangePreview: boolean
}

/** Selection services for view features. */
export interface SelectionServices {
  /** Day-level availability: skipped days, `minDate`/`maxDate` and `isDateDisabled`. */
  isDayDisabled(day: CalendarDate): boolean
  /** Whether the selection period (day, month or year) containing `day` can be selected. */
  isPeriodSelectable(day: CalendarDate): boolean
  getFlags(day: CalendarDate): SelectionFlags
  selectDay(day: CalendarDate): void
  /** Memoization dependencies of selection decoration (selection, preview, predicate). */
  getDecorationDependencies(): readonly unknown[]
}

/** Runtime services shared by core and features. Created once per calendar instance. */
/** A calendar system and locale to format in, instead of the configured ones. */
export interface FormatTarget {
  readonly calendarSystem: CalendarSystem
  readonly locale: string
}

export interface CalendarContext<TOptions extends object = object> {
  readonly engine: DateEngine
  /** The latest options. Read lazily; never cache across calls. */
  getOptions(): Readonly<TOptions>
  /** Resolved settings, memoized on the options that affect them. */
  getSettings(): CalendarSettings
  /** The active anchor date in the configured calendar system. */
  getAnchor(): CalendarDate
  /** Today in the configured calendar system and time zone, read from the clock. */
  getToday(): CalendarDate
  /** Converts a civil day to its public Date (start of day), cached per day and zone. */
  getDayDate(day: CalendarDate): DayDate
  /**
   * Formats a calendar date with a cached formatter for the configured locale and calendar, or for
   * another calendar system and locale (`as`), e.g. a secondary calendar.
   */
  formatDate(day: CalendarDate, format: CalendarDateFormatOptions, as?: FormatTarget): string
  /** Formats an instant in the configured calendar, locale and time zone (e.g. slot labels). */
  formatInstant(instant: Instant, format: InstantFormatOptions): string
  /** Formats an inclusive range of calendar dates. */
  formatDateRange(
    start: CalendarDate,
    end: CalendarDate,
    format: CalendarDateFormatOptions,
    as?: FormatTarget,
  ): string
  /** Moves the active date to `day` (clamped to bounds), as `goToDate` does. */
  goToDay(day: CalendarDate): void
  /** The visible ranges of the active view. */
  getVisibleRange(): VisibleRange
  /**
   * The API of another installed feature, typed from the feature. Use it for features listed in
   * `dependencies`; it throws for features that are not installed.
   */
  getFeatureApi<TTypes extends FeatureTypeLambda>(
    feature: CalendarFeature<TTypes>,
  ): ApplyFeatureTypes<TTypes, CalendarTypeParams>['api']
  /** Per-instance keyed memoization: recomputes only when a dependency changes (`Object.is`). */
  memo<T>(key: string, dependencies: readonly unknown[], compute: () => T): T
  /** Runs updates as one transaction: callbacks and notifications fire once. */
  batch<T>(run: () => T): T
  /** Proposes new internal values for state slices. */
  updateSlices(changes: Readonly<Record<string, unknown>>, reason: StateChangeReason): void
  /** The effective internal value of a slice (controlled values decoded). */
  getSliceValue(key: string): unknown
  readonly selection: SelectionServices
}

export interface SliceContext {
  readonly settings: CalendarSettings
}

/**
 * A state slice with an internal representation (e.g. ISO civil days) and a public one (native Dates).
 * Methods are declared with method syntax so slices of different types compose in one array.
 */
export interface StateSliceDefinition<TPublic, TInternal, TOptions extends object = object> {
  readonly key: string
  getInitial(context: SliceContext, options: Readonly<TOptions>): TInternal
  decode(value: TPublic, context: SliceContext): TInternal
  encode(value: TInternal, context: SliceContext): TPublic
  equals(a: TInternal, b: TInternal, context: SliceContext): boolean
  /** Compares public values; defaults to `Object.is` (and `getTime` for Dates). */
  isPublicEqual?(a: unknown, b: unknown): boolean
  /** Invokes the slice's option callback (e.g. `onDateChange`). */
  notify?(value: TPublic, change: StateChange, options: Readonly<TOptions>): void
}

export interface NavigationRequest {
  readonly anchor: CalendarDate
  readonly direction: 1 | -1
  /** Day of month the user intended before navigating through shorter months. */
  readonly preferredDay: number
}

/** A view: the primary period, rendered range, navigation and model of one view identifier. */
export interface CalendarViewDefinition<
  TModel extends object = object,
  TOptions extends object = object,
> {
  readonly id: string
  /** The primary period containing `anchor`. */
  getPeriod(context: CalendarContext<TOptions>, anchor: CalendarDate): CalendarDateRange
  /** Every civil day the model renders for `anchor`. Defaults to the primary period. */
  getRenderedRange?(context: CalendarContext<TOptions>, anchor: CalendarDate): CalendarDateRange
  /** The anchor after stepping one view period in `direction`. */
  navigate(context: CalendarContext<TOptions>, request: NavigationRequest): CalendarDate
  getModel(context: CalendarContext<TOptions>): TModel
}
