import { CalendarConfigurationError, instantFromDate } from '@day-kit/date-engine'
import { defineFeature } from '../../calendar/define-feature'
import { validatePositiveInteger } from '../../models/view-steps'
import type { CalendarContext } from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type { DayCell } from '../../types/model-types'
import type { EventModel, EventSegment } from '../event-management/event-types'
import type { EventsFeatureTypes } from '../event-management/events-feature'
import type {
  EventLayoutApi,
  EventLayoutOptions,
  RowEventFilter,
  RowEventLayout,
  RowEventPlacement,
  RowLayoutAlgorithm,
  RowLayoutItem,
  TimedEventLayout,
  TimedLayoutAlgorithm,
} from './layout-types'
import { defaultRowLayout } from './row-layout'
import { defaultTimedLayout } from './timed-layout'

export type EventLayoutFeatureTypes<TEvent> = StaticFeatureTypes<{
  options: EventLayoutOptions<TEvent>
  api: EventLayoutApi<TEvent>
}>

export interface EventLayoutAlgorithms {
  readonly timed?: TimedLayoutAlgorithm
  readonly row?: RowLayoutAlgorithm
}

type LayoutContext<TEvent> = CalendarContext<EventLayoutOptions<TEvent>>

interface DayBounds {
  readonly start: number
  readonly end: number
}

function compareById(a: { readonly id: string }, b: { readonly id: string }): number {
  if (a.id < b.id) return -1
  if (a.id > b.id) return 1
  return 0
}

function defaultEventOrder<TEvent>(a: EventModel<TEvent>, b: EventModel<TEvent>): number {
  if (a.start.getTime() !== b.start.getTime()) return a.start.getTime() - b.start.getTime()
  return b.end.getTime() - a.end.getTime()
}

/** Consumer order first, then start/longer-first, then id: deterministic for any input order. */
function segmentComparator<TEvent>(
  order: ((a: EventModel<TEvent>, b: EventModel<TEvent>) => number) | undefined,
): (a: EventSegment<TEvent>, b: EventSegment<TEvent>) => number {
  return (a, b) => {
    const custom = order?.(a.event, b.event) ?? 0
    if (custom !== 0) return custom
    const byTime = defaultEventOrder(a.event, b.event)
    return byTime !== 0 ? byTime : compareById(a, b)
  }
}

function slotPosition(
  slots: readonly { readonly start: Date; readonly end: Date }[],
  instant: number,
): { slotIndex: number; slotFraction: number } {
  let low = 0
  let high = slots.length - 1
  while (low < high) {
    const middle = (low + high + 1) >>> 1
    if ((slots[middle]?.start.getTime() ?? Infinity) <= instant) low = middle
    else high = middle - 1
  }
  const slot = slots[low]
  if (slot === undefined) return { slotIndex: 0, slotFraction: 0 }
  const length = slot.end.getTime() - slot.start.getTime()
  const fraction = length > 0 ? (instant - slot.start.getTime()) / length : 0
  return { slotIndex: low, slotFraction: fraction }
}

function matchesFilter(segment: EventSegment<unknown>, include: RowEventFilter): boolean {
  if (include === 'all') return true
  return include === 'all-day' ? segment.allDay : !segment.allDay
}

/** Groups day columns into runs of contiguous civil days (hidden weekdays split runs). */
function contiguousRuns(bounds: readonly DayBounds[]): { first: number; last: number }[] {
  const runs: { first: number; last: number }[] = []
  bounds.forEach((day, index) => {
    const run = runs[runs.length - 1]
    const previous = bounds[index - 1]
    if (run !== undefined && previous !== undefined && previous.end === day.start) run.last = index
    else runs.push({ first: index, last: index })
  })
  return runs
}

function createLayoutApi<TEvent>(
  context: LayoutContext<TEvent>,
  events: CalendarFeature<EventsFeatureTypes<TEvent>>,
  algorithms: Required<EventLayoutAlgorithms>,
): EventLayoutApi<TEvent> {
  const eventsApi = () => context.getFeatureApi(events)

  function dayBounds(days: readonly DayCell[]): DayBounds[] {
    const { engine } = context
    const { timeZone, calendarSystem } = context.getSettings()
    return days.map((cell) => {
      const day = engine.toCalendarDate(instantFromDate(cell.date), timeZone, calendarSystem)
      const next = engine.add(day, { days: 1 })
      return { start: cell.date.getTime(), end: engine.getDayStart(next, timeZone).instant }
    })
  }

  return {
    getTimedEventLayout(column) {
      const options = context.getOptions()
      const api = eventsApi()
      return context.memo(
        `timed-layout:${column.dayKey}`,
        [api.getEvents(), column, options.eventOrder],
        () => {
          const columnStart = column.start.getTime()
          const segments = api
            .getEventSegments({ start: column.start, end: column.end })
            .filter((segment) => !segment.allDay)
            .sort(segmentComparator(options.eventOrder))
          const placements = algorithms.timed(
            segments.map((segment) => ({
              id: segment.id,
              start: segment.start.getTime(),
              end: segment.end.getTime(),
            })),
          )
          return segments.map((segment): TimedEventLayout<TEvent> => {
            const placement = placements.get(segment.id) ?? {
              column: 0,
              columnCount: 1,
              columnSpan: 1,
            }
            const start = segment.start.getTime()
            return {
              ...placement,
              segment,
              startOffsetMinutes: (start - columnStart) / 60_000,
              durationMinutes: (segment.end.getTime() - start) / 60_000,
              ...slotPosition(column.slots, start),
            }
          })
        },
      )
    },

    getRowEventLayout(row) {
      const options = context.getOptions()
      const api = eventsApi()
      const include = row.include ?? 'all'
      validatePositiveInteger(row.maxLanes, 'maxLanes')
      // In the key, not the dependencies: rows laid out with different limits keep their own entry.
      const limit = row.maxLanes ?? options.maxEventLanes
      return context.memo(
        `row-layout:${row.days.map((day) => day.id).join('|')}:${include}:${String(limit)}`,
        [api.getEvents(), row.days, options.eventOrder, context.getSettings()],
        (): RowEventLayout<TEvent> => {
          const bounds = dayBounds(row.days)
          const compare = segmentComparator(options.eventOrder)
          const entries: { segment: EventSegment<TEvent>; item: RowLayoutItem }[] = []
          for (const run of contiguousRuns(bounds)) {
            const runStart = bounds[run.first]?.start ?? 0
            const runEnd = bounds[run.last]?.end ?? 0
            const segments = api.getEventSegments({
              start: new Date(runStart),
              end: new Date(runEnd),
            })
            for (const segment of segments) {
              if (!matchesFilter(segment, include)) continue
              const start = segment.start.getTime()
              const end = Math.max(segment.end.getTime(), start + 1)
              let startColumn = run.first
              while (startColumn < run.last && (bounds[startColumn]?.end ?? 0) <= start)
                startColumn++
              let endColumn = startColumn
              while (endColumn < run.last && (bounds[endColumn + 1]?.start ?? Infinity) < end)
                endColumn++
              entries.push({ segment, item: { id: segment.id, startColumn, endColumn } })
            }
          }
          entries.sort((a, b) => {
            if (a.item.startColumn !== b.item.startColumn)
              return a.item.startColumn - b.item.startColumn
            const spanA = a.item.endColumn - a.item.startColumn
            const spanB = b.item.endColumn - b.item.startColumn
            return spanA !== spanB ? spanB - spanA : compare(a.segment, b.segment)
          })
          const lanes = algorithms.row(entries.map((entry) => entry.item))
          const maxLanes = limit ?? Number.POSITIVE_INFINITY
          const hiddenByDay: EventSegment<TEvent>[][] = row.days.map(() => [])
          let laneCount = 0
          const placements = entries.map(({ segment, item }): RowEventPlacement<TEvent> => {
            const lane = lanes.get(item.id) ?? 0
            const isHidden = lane >= maxLanes
            if (isHidden) {
              for (let column = item.startColumn; column <= item.endColumn; column++) {
                hiddenByDay[column]?.push(segment)
              }
            } else {
              laneCount = Math.max(laneCount, lane + 1)
            }
            return {
              segment,
              startColumn: item.startColumn,
              columnSpan: item.endColumn - item.startColumn + 1,
              lane,
              isHidden,
            }
          })
          return {
            laneCount,
            placements,
            hiddenByDay,
            hiddenCountByDay: hiddenByDay.map((segments) => segments.length),
          }
        },
      )
    },
  }
}

/**
 * Headless event layout over an events feature: columns for timed events in time-grid columns, and
 * lanes with overflow counts for multi-day/all-day rows. Results are semantic (no pixels or CSS).
 * Pass `algorithms` to replace the defaults; omit the feature to disable layout entirely.
 */
export function eventLayoutFeature<TEvent>(
  events: CalendarFeature<EventsFeatureTypes<TEvent>>,
  algorithms: EventLayoutAlgorithms = {},
): CalendarFeature<EventLayoutFeatureTypes<TEvent>> {
  const resolved: Required<EventLayoutAlgorithms> = {
    timed: algorithms.timed ?? defaultTimedLayout,
    row: algorithms.row ?? defaultRowLayout,
  }
  return defineFeature<EventLayoutFeatureTypes<TEvent>>({
    name: 'event-layout',
    dependencies: [events],
    validateOptions(options) {
      validatePositiveInteger(options.maxEventLanes, 'maxEventLanes')
      if (options.eventOrder !== undefined && typeof options.eventOrder !== 'function') {
        throw new CalendarConfigurationError('eventOrder must be a comparison function.')
      }
    },
    createApi: (context) => createLayoutApi<TEvent>(context, events, resolved),
  })
}
