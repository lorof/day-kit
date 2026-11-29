import { eventLayoutFeature, eventsFeature, monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'

/** Your event shape: { id, start, end, allDay } needs no accessors. */
export interface CalendarItem {
  readonly id: string
  readonly title: string
  readonly start: Date
  readonly end: Date
  readonly allDay: true
}

// Module scope: the engine and the feature list must be stable.
export const dateEngine = createGregorianDateEngine()
export const items = eventsFeature<CalendarItem>()
export const features = [monthViewFeature, items, eventLayoutFeature(items)] as const
