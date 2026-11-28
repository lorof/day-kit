import { dateFromInstant, instantFromEpochMilliseconds } from '@day-kit/date-engine'
import type { EventSegment } from './event-types'
import type { NormalizedEvent } from './normalize-events'

/** Clips an event to `[periodStart, periodEnd)`. The caller guarantees intersection. */
export function segmentEvent<TEvent>(
  event: NormalizedEvent<TEvent>,
  periodStart: number,
  periodEnd: number,
  periodKey: string,
): EventSegment<TEvent> {
  const start = Math.max(event.start, periodStart)
  const end = Math.min(event.end, periodEnd)
  return {
    id: `${event.id}@${periodKey}`,
    event: event.model,
    start:
      start === event.start
        ? event.model.start
        : dateFromInstant(instantFromEpochMilliseconds(start)),
    end: end === event.end ? event.model.end : dateFromInstant(instantFromEpochMilliseconds(end)),
    allDay: event.allDay,
    continuesBefore: event.start < periodStart,
    continuesAfter: event.end > periodEnd,
  }
}
