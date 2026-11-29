import type { DayCell } from '../../types/model-types'
import type { EventModel, EventSegment } from '../event-management/event-types'

/** An interval to lay out, already sorted; `start`/`end` are epoch milliseconds. */
export interface LayoutItem {
  readonly id: string
  readonly start: number
  readonly end: number
}

export interface TimedPlacement {
  /** Zero-based column within the collision group. */
  readonly column: number
  /** Columns used by the event's collision group. */
  readonly columnCount: number
  /** Columns the event can extend over without colliding (at least 1). */
  readonly columnSpan: number
}

/** Places sorted timed items into columns. Replaceable through `eventLayoutFeature`. */
export type TimedLayoutAlgorithm = (
  items: readonly LayoutItem[],
) => ReadonlyMap<string, TimedPlacement>

export interface RowLayoutItem {
  readonly id: string
  readonly startColumn: number
  /** Inclusive. */
  readonly endColumn: number
}

/** Assigns lanes to sorted row items (`id` → lane). Replaceable through `eventLayoutFeature`. */
export type RowLayoutAlgorithm = (items: readonly RowLayoutItem[]) => ReadonlyMap<string, number>

/** Semantic layout of a timed event segment in a time-grid column. No pixels, no CSS. */
export interface TimedEventLayout<TEvent> extends TimedPlacement {
  readonly segment: EventSegment<TEvent>
  /** Elapsed minutes from the column start (same axis as `TimeSlot.offsetMinutes`). */
  readonly startOffsetMinutes: number
  /** Elapsed minutes of the segment. */
  readonly durationMinutes: number
  /** Index of the slot containing the segment start. */
  readonly slotIndex: number
  /** Position inside that slot, from 0 (slot start) to below 1. */
  readonly slotFraction: number
}

export interface RowEventPlacement<TEvent> {
  readonly segment: EventSegment<TEvent>
  /** Zero-based index into the row's days. */
  readonly startColumn: number
  readonly columnSpan: number
  readonly lane: number
  /** Beyond `maxLanes` (or `maxEventLanes`): render as "+N more" using `hiddenCountByDay`. */
  readonly isHidden: boolean
}

export interface RowEventLayout<TEvent> {
  /** Lanes used by visible placements. */
  readonly laneCount: number
  readonly placements: readonly RowEventPlacement<TEvent>[]
  /** Number of hidden segments per day column, for "+N more". */
  readonly hiddenCountByDay: readonly number[]
  /** The hidden segments per day column, in layout order (e.g. for a "+N more" popover). */
  readonly hiddenByDay: readonly (readonly EventSegment<TEvent>[])[]
}

export interface EventLayoutOptions<TEvent> {
  /** Maximum visible lanes per row; further events are hidden and counted. Default: unlimited. */
  readonly maxEventLanes?: number | undefined
  /**
   * Ordering before layout (ties are always broken by id, so results stay deterministic).
   * Default: start, longer first.
   */
  readonly eventOrder?: ((a: EventModel<TEvent>, b: EventModel<TEvent>) => number) | undefined
}

/** Which events a row layout includes. */
export type RowEventFilter = 'all' | 'all-day' | 'timed'

export interface RowLayoutInput {
  /** Days of the row in display order, e.g. `WeekRow.days` or `WeekModel.days`. */
  readonly days: readonly DayCell[]
  readonly include?: RowEventFilter
  /**
   * Visible lanes for this row, replacing `maxEventLanes`: e.g. what fits a measured cell
   * (`useRowLaneLimit` in the adapters). `undefined` falls back to `maxEventLanes`.
   */
  readonly maxLanes?: number | undefined
}

export interface EventLayoutApi<TEvent> {
  readonly getTimedEventLayout: (column: {
    readonly start: Date
    readonly end: Date
    readonly dayKey: string
    readonly slots: readonly { readonly start: Date; readonly end: Date }[]
  }) => readonly TimedEventLayout<TEvent>[]
  readonly getRowEventLayout: (row: RowLayoutInput) => RowEventLayout<TEvent>
}
