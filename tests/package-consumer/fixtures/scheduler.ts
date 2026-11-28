// Full scheduler: day and week views, time grid, events, layout and interactions.
import {
  createCalendar,
  dayViewFeature,
  eventInteractionsFeature,
  eventLayoutFeature,
  eventsFeature,
  timeGridFeature,
  weekViewFeature,
} from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'

const events = eventsFeature()
const calendar = createCalendar({
  dateEngine: createGregorianDateEngine(),
  features: [
    dayViewFeature,
    weekViewFeature,
    timeGridFeature,
    events,
    eventLayoutFeature(events),
    eventInteractionsFeature(events),
  ],
  events: [
    { id: 'a', start: new Date('2026-06-03T09:00:00Z'), end: new Date('2026-06-03T10:00:00Z') },
  ],
  initialState: { date: new Date('2026-06-03T12:00:00Z'), view: 'week' },
})
const [column] = calendar.getTimeGrid().columns
export const placed: number = column === undefined ? 0 : calendar.getTimedEventLayout(column).length
