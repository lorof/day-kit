import type { RangeDisabledPolicy, SelectionGranularity, SelectionMode } from './selection-types'
import type {
  CalendarDate,
  CalendarSystem,
  DateEngine,
  TextDirection,
  Weekday,
} from '@day-kit/date-engine'

/** A secondary calendar with defaults applied. */
export interface ResolvedSecondaryCalendar {
  readonly calendarSystem: CalendarSystem
  readonly locale: string
  readonly dayAdjustment: number
}

/** Options resolved to effective values (defaults applied, time zone canonicalized). */
export interface CalendarSettings {
  readonly engine: DateEngine
  readonly calendarSystem: CalendarSystem
  readonly locale: string
  readonly timeZone: string
  readonly weekStartsOn: Weekday
  readonly weekendDays: readonly Weekday[]
  readonly minimalDaysInFirstWeek: number
  readonly direction: TextDirection
  readonly secondaryCalendars: readonly ResolvedSecondaryCalendar[]
  /** Day adjustment of the primary calendar. */
  readonly dayAdjustment: number
  /** Day adjustments of the primary and secondary calendars, for the adjusted engine. */
  readonly adjustments: ReadonlyMap<CalendarSystem, number>
  /** A stable key of `adjustments`, for memo dependencies that do not include the settings. */
  readonly adjustmentsKey: string
  /** Earliest navigable civil day (ISO calendar handle), if constrained. */
  readonly minDay: CalendarDate | undefined
  /** Latest navigable civil day (ISO calendar handle), if constrained. */
  readonly maxDay: CalendarDate | undefined
  readonly selectionMode: SelectionMode
  readonly selectionGranularity: SelectionGranularity
  readonly selectionRequired: boolean
  readonly minRangeLength: number | undefined
  readonly maxRangeLength: number | undefined
  readonly maxSelections: number | undefined
  readonly rangeDisabledPolicy: RangeDisabledPolicy
}
