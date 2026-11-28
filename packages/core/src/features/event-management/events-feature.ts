import {
  CalendarConfigurationError,
  instantFromDate,
  type CalendarDate,
} from '@day-kit/date-engine'
import { defineFeature } from '../../calendar/define-feature'
import type { CalendarContext } from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type { DateRange } from '../../types/model-types'
import { createEventIndex, type EventIndex } from './event-index'
import type {
  CalendarEvent,
  DayEventSegments,
  EventModel,
  EventsApi,
  EventsOptions,
} from './event-types'
import {
  defaultAccessors,
  normalizeEvents,
  type NormalizedEvents,
  type ResolvedAccessors,
} from './normalize-events'
import { segmentEvent } from './segment-events'

export type EventsFeatureTypes<TEvent> = StaticFeatureTypes<{
  options: EventsOptions<TEvent>
  api: EventsApi<TEvent>
}>

interface EventStore<TEvent> {
  readonly normalized: NormalizedEvents<TEvent>
  readonly index: EventIndex<TEvent>
  readonly models: readonly EventModel<TEvent>[]
}

/** Option fields read by the feature, independent of the accessor typing. */
interface RawEventOptions<TEvent> {
  readonly events?: readonly TEvent[] | undefined
  readonly getEventId?: ((event: TEvent) => string) | undefined
  readonly getEventStart?: ((event: TEvent) => Date) | undefined
  readonly getEventEnd?: ((event: TEvent) => Date | null | undefined) | undefined
  readonly getEventAllDay?: ((event: TEvent) => boolean) | undefined
}

const emptyEvents: readonly never[] = []

function resolveAccessors<TEvent>(options: RawEventOptions<TEvent>): ResolvedAccessors<TEvent> {
  return {
    getId: options.getEventId ?? defaultAccessors.getId,
    getStart: options.getEventStart ?? defaultAccessors.getStart,
    getEnd: options.getEventEnd ?? defaultAccessors.getEnd,
    getAllDay: options.getEventAllDay ?? defaultAccessors.getAllDay,
  }
}

function getStore<TEvent>(context: CalendarContext<RawEventOptions<TEvent>>): EventStore<TEvent> {
  const options = context.getOptions()
  const { timeZone } = context.getSettings()
  // Depends only on consumer references and the time zone: calendar system, locale, selection and
  // navigation changes never re-normalize events (design decision: memoization).
  return context.memo(
    'event-store',
    [
      options.events,
      options.getEventId,
      options.getEventStart,
      options.getEventEnd,
      options.getEventAllDay,
      timeZone,
    ],
    () => {
      const normalized = normalizeEvents(options.events ?? emptyEvents, resolveAccessors(options), {
        engine: context.engine,
        timeZone,
      })
      return {
        normalized,
        index: createEventIndex(normalized.events),
        models: Object.freeze(normalized.events.map((event) => event.model)),
      }
    },
  )
}

function rangeBounds(range: DateRange): { start: number; end: number } {
  return {
    start: instantFromDate(range.start, 'range.start'),
    end: instantFromDate(range.end, 'range.end'),
  }
}

/** Civil days (active calendar) whose `[start, end)` intersects the range. */
function daysInRange(
  context: CalendarContext,
  start: number,
  end: number,
): { day: CalendarDate; start: number; end: number }[] {
  const { engine } = context
  const { timeZone, calendarSystem } = context.getSettings()
  const days: { day: CalendarDate; start: number; end: number }[] = []
  let day = engine.toCalendarDate(instantFromDate(new Date(start)), timeZone, calendarSystem)
  for (;;) {
    const dayStart = engine.getDayStart(day, timeZone).instant
    if (dayStart >= end) break
    const next = engine.add(day, { days: 1 })
    days.push({ day, start: dayStart, end: engine.getDayStart(next, timeZone).instant })
    day = next
  }
  return days
}

function createEventsApi<TEvent>(
  context: CalendarContext<RawEventOptions<TEvent>>,
): EventsApi<TEvent> {
  const query = (start: number, end: number) => getStore(context).index.query(start, end)
  const toModels = (start: number, end: number) => query(start, end).map((event) => event.model)

  return {
    getEvents: () => getStore(context).models,
    getEvent: (id) => getStore(context).normalized.byId.get(id)?.model,
    getEventIssues: () => getStore(context).normalized.issues,
    getVisibleEvents() {
      const { fetch } = context.getVisibleRange()
      const { start, end } = rangeBounds(fetch)
      return context.memo('visible-events', [getStore(context), start, end], () =>
        toModels(start, end),
      )
    },
    getEventsForDate(date) {
      const { timeZone, calendarSystem } = context.getSettings()
      const day = context.engine.toCalendarDate(
        instantFromDate(date, 'date'),
        timeZone,
        calendarSystem,
      )
      const start = context.engine.getDayStart(day, timeZone).instant
      const end = context.engine.getDayStart(context.engine.add(day, { days: 1 }), timeZone).instant
      return toModels(start, end)
    },
    getEventsInRange(range) {
      const { start, end } = rangeBounds(range)
      return toModels(start, end)
    },
    getEventSegments(range) {
      const { start, end } = rangeBounds(range)
      const key = `${start}-${end}`
      return query(start, end).map((event) => segmentEvent(event, start, end, key))
    },
    getDailyEventSegments(range) {
      const { start, end } = rangeBounds(range)
      const store = getStore(context)
      return context.memo(`daily-segments:${start}-${end}`, [store, context.getSettings()], () =>
        daysInRange(context, start, end).map((entry): DayEventSegments<TEvent> => {
          const periodStart = Math.max(entry.start, start)
          const periodEnd = Math.min(entry.end, end)
          const dayKey = context.engine.toKey(entry.day)
          return {
            dayKey,
            start: context.getDayDate(entry.day).date,
            end: context.getDayDate(context.engine.add(entry.day, { days: 1 })).date,
            segments: store.index
              .query(periodStart, periodEnd)
              .map((event) => segmentEvent(event, periodStart, periodEnd, dayKey)),
          }
        }),
      )
    },
  }
}

/**
 * Generic events. The event type is captured by the factory, so accessors are type-checked:
 *
 * ```ts
 * const appointments = eventsFeature<Appointment>() // create once (module scope)
 * createCalendar({ features: [monthViewFeature, appointments], events, getEventId: (a) => a.id, … })
 * ```
 *
 * Accessors are optional for the conventional `{ id, start, end?, allDay? }` shape.
 */
export function eventsFeature<TEvent = CalendarEvent>(): CalendarFeature<
  EventsFeatureTypes<TEvent>
> {
  return defineFeature<EventsFeatureTypes<TEvent>>({
    name: 'events',
    validateOptions(options) {
      const raw: RawEventOptions<TEvent> = options
      if (raw.events !== undefined && !Array.isArray(raw.events)) {
        throw new CalendarConfigurationError('events must be an array.')
      }
    },
    createApi: (context) => createEventsApi<TEvent>(context),
  })
}
