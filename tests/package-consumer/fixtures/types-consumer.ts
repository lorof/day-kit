// Type-level consumer check against the published declarations (no source condition).
import {
  createCalendar,
  eventsFeature,
  monthViewFeature,
  type EventModel,
  type RangeSelection,
} from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { useCalendar } from '@day-kit/react'

interface Appointment {
  readonly uuid: string
  readonly startsAt: Date
}
const appointments = eventsFeature<Appointment>()
const calendar = createCalendar({
  dateEngine: createTemporalDateEngine(),
  features: [monthViewFeature, appointments],
  selectionMode: 'range',
  events: [],
  getEventId: (event) => event.uuid,
  getEventStart: (event) => event.startsAt,
})
export const selection: RangeSelection = calendar.getSelection()
export const events: readonly EventModel<Appointment>[] = calendar.getEvents()
createCalendar({
  dateEngine: createTemporalDateEngine(),
  features: [monthViewFeature],
  // @ts-expect-error unknown option
  fixedWeekz: true,
})
export const hook: typeof useCalendar = useCalendar
