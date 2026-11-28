import { describe, expectTypeOf, it } from 'vitest'
import {
  createCalendar,
  eventsFeature,
  monthViewFeature,
  type CalendarEvent,
  type EventModel,
  type EventSegment,
} from '../src/index'
import { engine } from './helpers'

interface Appointment {
  readonly uuid: string
  readonly startsAt: Date
  readonly title: string
}

const appointments = eventsFeature<Appointment>()
const conventional = eventsFeature()

describe('event types', () => {
  it('infers the consumer event type everywhere', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features: [monthViewFeature, appointments],
      events: [],
      getEventId: (event) => {
        expectTypeOf(event).toEqualTypeOf<Appointment>()
        return event.uuid
      },
      getEventStart: (event) => event.startsAt,
    })
    expectTypeOf(calendar.getEvents()).toEqualTypeOf<readonly EventModel<Appointment>[]>()
    expectTypeOf(calendar.getEvents()[0]?.original.title).toEqualTypeOf<string | undefined>()
    expectTypeOf(calendar.getEventSegments).returns.toEqualTypeOf<
      readonly EventSegment<Appointment>[]
    >()
  })

  it('makes accessors optional for the conventional shape', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features: [monthViewFeature, conventional],
      events: [{ id: 'a', start: new Date() }],
    })
    expectTypeOf(calendar.getEvent('a')).toEqualTypeOf<EventModel<CalendarEvent> | undefined>()
  })

  it('requires accessors for custom shapes', () => {
    function invalidUsage(): void {
      // @ts-expect-error getEventId and getEventStart are required for Appointment
      createCalendar({ dateEngine: engine, features: [monthViewFeature, appointments], events: [] })
      createCalendar({
        dateEngine: engine,
        features: [monthViewFeature, appointments],
        // @ts-expect-error events must be Appointments
        events: [{ id: 'a', start: new Date() }],
        getEventId: (event: Appointment) => event.uuid,
        getEventStart: (event: Appointment) => event.startsAt,
      })
      // @ts-expect-error events require the events feature
      createCalendar({ dateEngine: engine, features: [monthViewFeature], events: [] })
    }
    expectTypeOf(invalidUsage).toBeFunction()
  })
})
