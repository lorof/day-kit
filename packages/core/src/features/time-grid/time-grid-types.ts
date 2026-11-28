import type { Disambiguation, Weekday } from '@day-kit/date-engine'

export interface TimeGridOptions {
  /** Default: 30. */
  readonly slotDurationMinutes?: number | undefined
  /** Granularity for snapping interactions. Default: `slotDurationMinutes`. */
  readonly snapDurationMinutes?: number | undefined
  /** Local wall-clock start, `HH:MM`. Default: `'00:00'`. */
  readonly startTime?: string | undefined
  /** Local wall-clock end, `HH:MM`, after `startTime`; `'24:00'` is the end of the day. Default: `'24:00'`. */
  readonly endTime?: string | undefined
  /** How `startTime`/`endTime` resolve when they do not exist or repeat. Default: `'compatible'`. */
  readonly timeDisambiguation?: Disambiguation | undefined
  /** Weekdays that get a column (shared with the week view). Default: all. */
  readonly visibleWeekdays?: readonly Weekday[] | undefined
}

export interface WallClock {
  readonly hour: number
  readonly minute: number
}

/** A time slot: an elapsed interval between two consecutive grid boundaries. */
export interface TimeSlot {
  /** `dayKey@startEpochMs`: distinct for repeated wall times. */
  readonly id: string
  readonly dayKey: string
  readonly start: Date
  readonly end: Date
  /** Elapsed minutes. Differs from `slotDurationMinutes` around time-zone transitions. */
  readonly durationMinutes: number
  /** Elapsed minutes from the column start: the axis used by event layout. */
  readonly offsetMinutes: number
  readonly wallClock: WallClock
  /** Localized start time. */
  readonly label: string
  /** The slot's wall-clock time occurs twice on this day (clocks set back). */
  readonly isRepeated: boolean
  /** Shorter than `slotDurationMinutes` (cut by a transition or the grid end). */
  readonly isShortened: boolean
  /** Longer than `slotDurationMinutes` (spans a gap where clocks moved forward). */
  readonly isLengthened: boolean
}

/** One civil day of the time grid. */
export interface TimeGridColumn {
  readonly id: string
  readonly dayKey: string
  /** Start of the civil day. */
  readonly date: Date
  /** Start of the grid on this day (`startTime` resolved). */
  readonly start: Date
  /** End of the grid on this day (`endTime` resolved). */
  readonly end: Date
  /** Elapsed minutes from `start` to `end` (e.g. 1380 on a 23-hour day). */
  readonly durationMinutes: number
  readonly slots: readonly TimeSlot[]
  /** Time-zone transitions inside the column. */
  readonly transitions: readonly Date[]
}

export interface TimeGridModel {
  readonly slotDurationMinutes: number
  readonly snapDurationMinutes: number
  readonly startTime: string
  readonly endTime: string
  readonly columns: readonly TimeGridColumn[]
}

export interface TimeGridApi {
  /** Columns for the civil days of the active view's period (respecting `visibleWeekdays`). */
  readonly getTimeGrid: () => TimeGridModel
  /** The column of the civil day containing `date`. */
  readonly getTimeGridColumn: (date: Date) => TimeGridColumn
  /**
   * The instant at `offsetMinutes` elapsed minutes after the column start, clamped to the column:
   * the inverse of `offsetMinutes`, for turning a pointer position into an interaction position.
   */
  readonly getTimeGridInstant: (
    column: { readonly start: Date; readonly end: Date },
    offsetMinutes: number,
  ) => Date
}
