import {
  dayViewFeature,
  eventInteractionsFeature,
  eventLayoutFeature,
  eventsFeature,
  monthPickerViewFeature,
  monthViewFeature,
  timeGridFeature,
  weekViewFeature,
  yearViewFeature,
  yearsViewFeature,
  type Calendar,
  type CalendarParams,
  type SelectionMode,
} from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { agendaFeature } from './agenda-feature'
import type { PlaygroundEvent } from './playground-event'

/** One engine for the whole app: engines are stateless and should be created once. */
export const dateEngine = createTemporalDateEngine()

const playgroundEvents = eventsFeature<PlaygroundEvent>()

/** Every view plus the event stack. Stable: features cannot change after a calendar is created. */
export const playgroundFeatures = [
  dayViewFeature,
  weekViewFeature,
  monthViewFeature,
  monthPickerViewFeature,
  yearViewFeature,
  yearsViewFeature,
  timeGridFeature,
  playgroundEvents,
  eventLayoutFeature(playgroundEvents),
  eventInteractionsFeature(playgroundEvents),
  agendaFeature(playgroundEvents),
] as const

export type PlaygroundCalendar = Calendar<typeof playgroundFeatures, CalendarParams<SelectionMode>>
export type PlaygroundView = ReturnType<PlaygroundCalendar['getView']>
