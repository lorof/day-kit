import { defineFeature } from '../../calendar/define-feature'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type { EventsFeatureTypes } from '../event-management/events-feature'
import { timelineFeature } from './timeline-feature'
import type { TimelineLayout, TimelineLayoutApi, TimelinePlacement } from './timeline-types'

export type TimelineLayoutFeatureTypes<TEvent> = StaticFeatureTypes<{
  api: TimelineLayoutApi<TEvent>
}>

/**
 * Bars for events on the timeline (`timelineFeature`): positions on the axis, clipping flags and
 * lanes so that overlapping events in one row never share a lane. Rows are yours: lay out one task,
 * one resource or every event by passing a `filter`.
 */
export function timelineLayoutFeature<TEvent>(
  events: CalendarFeature<EventsFeatureTypes<TEvent>>,
): CalendarFeature<TimelineLayoutFeatureTypes<TEvent>> {
  return defineFeature<TimelineLayoutFeatureTypes<TEvent>>({
    name: 'timeline-layout',
    dependencies: [events, timelineFeature],
    createApi: (context) => ({
      getTimelineLayout(query = {}) {
        const timeline = context.getFeatureApi(timelineFeature)
        const model = timeline.getTimeline()
        const all = context.getFeatureApi(events).getEventsInRange({
          start: model.start,
          end: model.end,
        })
        return context.memo(
          `timeline-layout:${model.start.toISOString()}`,
          [model, all, query.filter],
          (): TimelineLayout<TEvent> => {
            const selected = query.filter === undefined ? all : all.filter(query.filter)
            const bars = selected.map((event) => {
              const start = timeline.getTimelinePosition(event.start)
              const end = timeline.getTimelinePosition(event.end)
              return {
                event,
                startPosition: Math.max(start, 0),
                endPosition: Math.min(end, model.length),
                continuesBefore: start < 0,
                continuesAfter: end > model.length,
              }
            })
            // Earlier first, then longer first, then by id: deterministic for any input order.
            bars.sort(
              (a, b) =>
                a.startPosition - b.startPosition ||
                b.endPosition - b.startPosition - (a.endPosition - a.startPosition) ||
                (a.event.id < b.event.id ? -1 : 1),
            )
            const laneEnds: number[] = []
            const placements = bars.map((bar): TimelinePlacement<TEvent> => {
              // First lane free at the bar's start; touching bars (end === start) share a lane.
              let lane = laneEnds.findIndex((laneEnd) => laneEnd <= bar.startPosition)
              if (lane === -1) lane = laneEnds.length
              laneEnds[lane] = Math.max(bar.endPosition, bar.startPosition)
              return { id: `${bar.event.id}@timeline`, ...bar, lane }
            })
            return { laneCount: laneEnds.length, placements }
          },
        )
      },
    }),
  })
}
