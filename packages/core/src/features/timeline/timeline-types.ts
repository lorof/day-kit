import type { CalendarDateFields } from '@day-kit/date-engine'
import type { DayCell } from '../../types/model-types'
import type { EventModel } from '../event-management/event-types'

/** The size of one tick on the axis. */
export type TimelineScale = 'hour' | 'day' | 'week' | 'month'

export interface TimelineOptions {
  /** Default: `'day'`. */
  readonly timelineScale?: TimelineScale | undefined
  /**
   * Length of the period: days for `'hour'` and `'day'`, weeks for `'week'`, months for `'month'`.
   * Defaults: 1 day, 30 days, 12 weeks, 12 months.
   */
  readonly timelineLength?: number | undefined
  /** How far `next()`/`previous()` move, in the same unit. Default: `timelineLength`. */
  readonly timelineStep?: number | undefined
}

/** One tick of the axis: an hour, day, week or month. */
export interface TimelineTick {
  readonly id: string
  readonly start: Date
  readonly end: Date
  /** Start on the axis, in axis units (`unit`). */
  readonly position: number
  /** Length on the axis, in axis units: 1 for a day, 7 for a week, 29-31 (or 5) for a month. */
  readonly size: number
  readonly label: string
  /** Contains today (always false for hour ticks: draw "now" with `getTimelinePosition`). */
  readonly isCurrent: boolean
  /** The day, decorated like any day cell (secondary calendars, weekend, selection): day scale only. */
  readonly day?: DayCell | undefined
}

/** A header band above the ticks: a month or year of a calendar, or a day on the hour scale. */
export interface TimelineGroup {
  readonly id: string
  readonly start: Date
  readonly end: Date
  /** Clipped to the timeline, in axis units. */
  readonly position: number
  readonly size: number
  readonly label: string
  /** Fields of the group's first day in its calendar (the group may start before the timeline). */
  readonly fields: CalendarDateFields
}

export interface TimelineModel {
  readonly view: 'timeline'
  readonly scale: TimelineScale
  /**
   * The axis unit: civil days (a 23- or 25-hour day is still 1, so day widths are equal), or elapsed
   * hours on the hour scale (a 25-hour day is 25 hours long).
   */
  readonly unit: 'day' | 'hour'
  readonly start: Date
  readonly end: Date
  /** Axis length in units. */
  readonly length: number
  readonly label: string
  readonly ticks: readonly TimelineTick[]
  /** Every civil day of the period, decorated like day cells. */
  readonly days: readonly DayCell[]
  /** The band above the ticks in the primary calendar: months (days, weeks), years (months), days (hours). */
  readonly groups: readonly TimelineGroup[]
  /** The months of each secondary calendar, in `secondaryCalendars` order. */
  readonly secondaryGroups: readonly (readonly TimelineGroup[])[]
}

export interface TimelineApi {
  /** The axis of the active timeline period. */
  readonly getTimeline: () => TimelineModel
  /** Where `date` falls on the axis, in axis units (may be outside `[0, length]`). */
  readonly getTimelinePosition: (date: Date) => number
  /** The instant at an axis position, e.g. under the pointer. */
  readonly getTimelineInstant: (position: number) => Date
}

export interface TimelinePlacement<TEvent> {
  readonly id: string
  readonly event: EventModel<TEvent>
  /** Clipped to the timeline, in axis units. */
  readonly startPosition: number
  readonly endPosition: number
  /** Lane within the laid-out set; overlapping events get different lanes. */
  readonly lane: number
  readonly continuesBefore: boolean
  readonly continuesAfter: boolean
}

export interface TimelineLayout<TEvent> {
  readonly laneCount: number
  readonly placements: readonly TimelinePlacement<TEvent>[]
}

export interface TimelineLayoutQuery<TEvent> {
  /** The events of one row, e.g. one resource or one task. Default: every event in the period. */
  readonly filter?: ((event: EventModel<TEvent>) => boolean) | undefined
}

export interface TimelineLayoutApi<TEvent> {
  /** Bars of the events in the active timeline period, with lanes (no pixels). */
  readonly getTimelineLayout: (query?: TimelineLayoutQuery<TEvent>) => TimelineLayout<TEvent>
}
