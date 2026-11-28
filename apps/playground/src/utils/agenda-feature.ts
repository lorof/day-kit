import {
  defineFeature,
  type CalendarFeature,
  type CalendarViewDefinition,
  type EventModel,
  type EventsFeatureTypes,
  type StaticFeatureTypes,
} from '@day-kit/core'

export interface AgendaDay<TEvent> {
  readonly dayKey: string
  readonly date: Date
  readonly label: string
  readonly isToday: boolean
  readonly events: readonly EventModel<TEvent>[]
}

export interface AgendaModel<TEvent> {
  readonly view: 'agenda'
  readonly days: readonly AgendaDay<TEvent>[]
}

const agendaLength = 7

/**
 * A custom view written outside the library: seven days with their events, using only the public
 * feature contract (`defineFeature`, `CalendarViewDefinition`, `context.getFeatureApi`).
 */
export function agendaFeature<TEvent>(
  events: CalendarFeature<EventsFeatureTypes<TEvent>>,
): CalendarFeature<StaticFeatureTypes<{ views: 'agenda'; viewModel: AgendaModel<TEvent> }>> {
  const view: CalendarViewDefinition<AgendaModel<TEvent>> = {
    id: 'agenda',
    getPeriod: (context, anchor) => ({
      start: anchor,
      end: context.engine.add(anchor, { days: agendaLength }),
    }),
    navigate: (context, request) =>
      context.engine.add(request.anchor, { days: agendaLength * request.direction }),
    getModel(context) {
      const { engine } = context
      const anchor = context.getAnchor()
      const todayKey = engine.toKey(context.getToday())
      const eventsApi = context.getFeatureApi(events)
      const days = Array.from({ length: agendaLength }, (_, offset) => {
        const day = engine.add(anchor, { days: offset })
        const { date } = context.getDayDate(day)
        return {
          dayKey: engine.toKey(day),
          date,
          label: context.formatDate(day, { weekday: 'long', month: 'long', day: 'numeric' }),
          isToday: engine.toKey(day) === todayKey,
          events: eventsApi.getEventsForDate(date),
        }
      })
      return { view: 'agenda', days }
    },
  }
  return defineFeature({ name: 'agenda', dependencies: [events], views: [view] })
}
