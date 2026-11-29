import {
  dayViewFeature,
  eventInteractionsFeature,
  eventLayoutFeature,
  eventsFeature,
  monthViewFeature,
  timeGridFeature,
  weekViewFeature,
  type Calendar,
  type CalendarParams,
  type CalendarSystemOption,
  type EventChangeProposal,
  type EventCreateProposal,
  type SecondaryCalendarOption,
  type ValidationResult,
} from '@day-kit/core'
// All 16 calendar systems. For Gregorian only, use createGregorianDateEngine from
// '@day-kit/core/temporal-gregorian' (about 4 kB gzip smaller).
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { useCalendar } from '@day-kit/react'

/** The event shape this component renders. Change it freely: it is your code. */
export interface CalendarEvent {
  readonly id: string
  readonly title: string
  readonly start: Date
  readonly end: Date
  readonly allDay?: boolean
  readonly color?: EventColor
}

export type EventColor = 'blue' | 'green' | 'amber' | 'rose' | 'violet'
export type EventCalendarView = 'month' | 'week' | 'day'

// Module scope: the engine and the feature list must be stable.
const dateEngine = createTemporalDateEngine()
const calendarEvents = eventsFeature<CalendarEvent>()
const features = [
  dayViewFeature,
  weekViewFeature,
  monthViewFeature,
  timeGridFeature,
  calendarEvents,
  eventLayoutFeature(calendarEvents),
  eventInteractionsFeature(calendarEvents),
] as const

export type EventCalendarInstance = Calendar<typeof features, CalendarParams<'none'>>

export interface EventCalendarOptions {
  readonly events: readonly CalendarEvent[]
  /** IANA time zone. Defaults to the browser's zone. */
  readonly timeZone?: string | undefined
  readonly locale?: string | undefined
  /**
   * An id, or `{ calendarSystem, dayAdjustment }` to shift its dates by whole days (e.g. Hijri moon
   * sighting); the entries of `secondaryCalendars` take the same shape.
   */
  readonly calendarSystem?: CalendarSystemOption | undefined
  /** Calendars shown under each day, e.g. `['hebrew']` or `[{ calendarSystem: 'chinese', locale: 'zh-CN' }]`. */
  readonly secondaryCalendars?: readonly SecondaryCalendarOption[] | undefined
  readonly defaultView?: EventCalendarView | undefined
  /** The date shown first. Defaults to today. */
  readonly defaultDate?: Date | undefined
  /** Visible hours of the week and day views, as `HH:MM`. */
  readonly startTime?: string | undefined
  readonly endTime?: string | undefined
  /** Moves and resizes: persist them, or ignore them. Events are never mutated. */
  readonly onEventChange?: ((change: EventChangeProposal<CalendarEvent>) => void) | undefined
  /** Drag on an empty part of the time grid. */
  readonly onEventCreate?: ((draft: EventCreateProposal) => void) | undefined
  readonly onEventClick?: ((event: CalendarEvent) => void) | undefined
  /** Your own rules, checked live while dragging: `true`, `false` or a message. */
  readonly validateEventChange?:
    ((change: EventChangeProposal<CalendarEvent>) => ValidationResult) | undefined
}

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

/** All calendar logic comes from day-kit; the components in this folder only render its models. */
export function useEventCalendar(options: EventCalendarOptions): EventCalendarInstance {
  return useCalendar({
    dateEngine,
    features,
    events: options.events,
    timeZone: options.timeZone ?? browserTimeZone,
    locale: options.locale,
    calendarSystem: options.calendarSystem,
    secondaryCalendars: options.secondaryCalendars,
    initialState: {
      view: options.defaultView ?? 'week',
      ...(options.defaultDate === undefined ? {} : { date: options.defaultDate }),
    },
    // The all-day strip of week and day views; month cells fit their height (useRowLaneLimit).
    maxEventLanes: 3,
    slotDurationMinutes: 30,
    snapDurationMinutes: 15,
    startTime: options.startTime,
    endTime: options.endTime,
    onEventChange: options.onEventChange,
    onEventCreate: options.onEventCreate,
    onEventClick: (event) => options.onEventClick?.(event.original),
    validateEventChange: options.validateEventChange,
  })
}
