import type {
  CalendarDateFields,
  CalendarSystem,
  TextDirection,
  Weekday,
} from '@day-kit/date-engine'

/** A half-open interval of native Dates `[start, end)`. */
export interface DateRange {
  readonly start: Date
  readonly end: Date
}

export interface VisibleRange {
  /** The primary calendar period of the active view (e.g. the month). */
  readonly period: DateRange
  /** Every civil day that the active view model renders, including outside-month days. */
  readonly rendered: DateRange
  /** The range consumers should fetch events for. Equals `rendered` unless a feature widens it. */
  readonly fetch: DateRange
}

export interface WeekdayHeader {
  readonly weekday: Weekday
  readonly isWeekend: boolean
  readonly narrowLabel: string
  readonly shortLabel: string
  readonly longLabel: string
}

export type WeekNumberSystem = 'iso' | 'locale'

/** Which week numbers to compute: none, ISO-8601 weeks, or locale rules in the active calendar. */
export type WeekNumbering = 'none' | WeekNumberSystem

/** A week number, labelled with the numbering system that produced it. */
export interface WeekNumber {
  readonly system: WeekNumberSystem
  readonly week: number
  /** The year the week belongs to (ISO week-year or calendar year for locale numbering). */
  readonly year: number
}

/** A civil day in a rendered grid. */
/**
 * The same civil day in a secondary calendar system (`secondaryCalendars`), for showing it next to
 * the primary date: "15" with "5" or "6日" below it. Only for display; selection, navigation
 * and events always use the primary calendar.
 */
export interface SecondaryDay {
  readonly calendarSystem: CalendarSystem
  /** Calendar-specific fields of the (adjusted) day in this calendar system. */
  readonly fields: CalendarDateFields
  /**
   * Localized day number from `Intl`: "6", "6日", "٥". Traditional names (such as Chinese lunar day
   * names) are not part of `Intl`; build them from `fields.day` if you need them.
   */
  readonly label: string
  /** Localized month name: "Adar II", "六月". */
  readonly monthLabel: string
  /** Localized full date, e.g. for titles. */
  readonly fullLabel: string
  /** The first day of a month in this calendar: where calendars usually show the month name. */
  readonly isFirstDayOfMonth: boolean
}

export interface DayCell {
  /** Rendered-cell identity: unique per grid (a day can appear in two month grids). */
  readonly id: string
  /** Civil-day identity: the same for every cell showing this day, e.g. `hebrew:2024-03-01`. */
  readonly dayKey: string
  /** Start of the civil day in the configured time zone. */
  readonly date: Date
  readonly fields: CalendarDateFields
  /** Localized day-of-month label. */
  readonly label: string
  /** Localized full date, suitable for accessible names. */
  readonly fullLabel: string
  /** The day in each secondary calendar, in `secondaryCalendars` order (empty without them). */
  readonly secondary: readonly SecondaryDay[]
  readonly isToday: boolean
  readonly isWeekend: boolean
  readonly isOutsideMonth: boolean
  /** The day does not exist in the time zone; `date` is the start of the next existing day. */
  readonly isSkipped: boolean
  /** Skipped, outside `minDate`/`maxDate`, or rejected by `isDateDisabled`. */
  readonly isDisabled: boolean
  readonly isSelected: boolean
  readonly isRangeStart: boolean
  readonly isRangeEnd: boolean
  readonly isInRange: boolean
  /** Between the start of an incomplete range and the range preview. */
  readonly isRangePreview: boolean
  /** Applies the selection behaviour to this day (no-op when disabled or `selectionMode: 'none'`). */
  readonly select: () => void
}

export interface WeekRow {
  readonly id: string
  readonly start: Date
  readonly end: Date
  readonly days: readonly DayCell[]
  /** Present when week numbering is enabled. */
  readonly weekNumber?: WeekNumber
}

export interface MonthModel {
  readonly id: string
  readonly calendarSystem: CalendarSystem
  readonly start: Date
  readonly end: Date
  readonly year: number
  readonly month: number
  readonly monthCode: string
  readonly isLeapMonth: boolean
  readonly era?: string
  readonly eraYear?: number
  readonly daysInMonth: number
  readonly monthsInYear: number
  /** Localized month and year, e.g. "Adar I 5784". */
  readonly label: string
  /** Localized month name. */
  readonly monthLabel: string
  /**
   * The months of each secondary calendar this month spans, in `secondaryCalendars` order, e.g.
   * "Adar I – Adar II 5784". Empty without secondary calendars.
   */
  readonly secondaryLabels: readonly string[]
  readonly weekdays: readonly WeekdayHeader[]
  readonly weeks: readonly WeekRow[]
}

export interface LocalizationInfo {
  readonly locale: string
  readonly calendarSystem: CalendarSystem
  readonly timeZone: string
  readonly weekStartsOn: Weekday
  readonly weekendDays: readonly Weekday[]
  readonly minimalDaysInFirstWeek: number
  readonly direction: TextDirection
}

/** A day rendered on its own (day view), with its elapsed length. */
export interface DayModel extends DayCell {
  /** Start of the next civil day. */
  readonly end: Date
  /** Elapsed minutes of the civil day: 1380 or 1500 on DST transitions, 1410/1470 for 30-minute shifts. */
  readonly durationMinutes: number
}

export interface WeekModel {
  readonly id: string
  /** Start of the first day of the full week (hidden weekdays included). */
  readonly start: Date
  readonly end: Date
  /** Localized range label of the visible days, e.g. "Mar 11 – 15, 2024". */
  readonly label: string
  /** Visible days only (see `visibleWeekdays`), in display order. */
  readonly days: readonly DayCell[]
  readonly weekNumber?: WeekNumber
}

/** A month or year rendered as one selectable cell. */
export interface PeriodCell {
  readonly id: string
  readonly start: Date
  readonly end: Date
  readonly label: string
  /** Contains today. */
  readonly isCurrent: boolean
  /** Entirely outside `minDate`/`maxDate`, or not selectable at this selection granularity. */
  readonly isDisabled: boolean
  /** Selection flags are set when `selectionGranularity` matches the cell's unit. */
  readonly isSelected: boolean
  readonly isRangeStart: boolean
  readonly isRangeEnd: boolean
  readonly isInRange: boolean
  readonly isRangePreview: boolean
  /** Applies the selection behaviour to the period's first day. */
  readonly select: () => void
  /** Moves the active date to the period's first day. */
  readonly goTo: () => void
}

export interface MonthCell extends PeriodCell {
  readonly year: number
  readonly month: number
  readonly monthCode: string
  readonly isLeapMonth: boolean
  readonly daysInMonth: number
  readonly shortLabel: string
}

export interface EraSpan {
  readonly era: string
  readonly eraYear: number
  /** Start of the first day of this era within the year. */
  readonly start: Date
}

export interface YearInfo {
  readonly id: string
  readonly start: Date
  readonly end: Date
  readonly year: number
  readonly era?: string
  readonly eraYear?: number
  /** Every era in the year, in order (two entries when an era begins mid-year). */
  readonly eras: readonly EraSpan[]
  readonly label: string
  readonly monthsInYear: number
  readonly daysInYear: number
  readonly inLeapYear: boolean
}

export interface YearCell extends PeriodCell {
  readonly year: number
  readonly era?: string
  readonly eraYear?: number
  readonly eras: readonly EraSpan[]
  readonly monthsInYear: number
  readonly inLeapYear: boolean
}
