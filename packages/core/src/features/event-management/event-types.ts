import type { DateRange } from '../../types/model-types'

/** The conventional event shape; other shapes are supported through accessors. */
export interface CalendarEvent {
  readonly id: string
  readonly start: Date
  readonly end?: Date | null | undefined
  readonly allDay?: boolean | undefined
}

export interface EventAccessors<TEvent> {
  readonly getEventId: (event: TEvent) => string
  readonly getEventStart: (event: TEvent) => Date
  /** Exclusive end. Missing: zero-duration timed event or one-day all-day event. */
  readonly getEventEnd?: ((event: TEvent) => Date | null | undefined) | undefined
  readonly getEventAllDay?: ((event: TEvent) => boolean) | undefined
}

/** Accessors are optional for the conventional shape and required (id, start) otherwise. */
export type EventAccessorOptions<TEvent> = [TEvent] extends [CalendarEvent]
  ? Partial<EventAccessors<TEvent>>
  : EventAccessors<TEvent>

export type EventsOptions<TEvent> = EventAccessorOptions<TEvent> & {
  /** Consumer-owned events. Never mutated. Keep the array reference stable between updates. */
  readonly events?: readonly TEvent[] | undefined
}

export type EventIssueKind =
  'missing-id' | 'duplicate-id' | 'invalid-start' | 'invalid-end' | 'negative-duration'

/** An event excluded from models, with the reason. Nothing is silently repaired. */
export interface EventIssue<TEvent> {
  readonly kind: EventIssueKind
  readonly index: number
  readonly event: TEvent
  readonly id?: string
  readonly message: string
}

/** An immutable, normalized event. `original` is the consumer object. */
export interface EventModel<TEvent> {
  readonly id: string
  readonly original: TEvent
  /** Timed: the start instant. All-day: the start of the first civil day. */
  readonly start: Date
  /** Exclusive. All-day: the start of the civil day after the last day. */
  readonly end: Date
  readonly allDay: boolean
  /** Elapsed minutes of `[start, end)` (all-day days can be 23 or 25 hours). */
  readonly durationMinutes: number
}

/** The part of an event inside a period, with continuation metadata. */
export interface EventSegment<TEvent> {
  /** `eventId@periodKey`: stable for the same event and period. */
  readonly id: string
  readonly event: EventModel<TEvent>
  readonly start: Date
  readonly end: Date
  readonly allDay: boolean
  readonly continuesBefore: boolean
  readonly continuesAfter: boolean
}

/** Segments of one civil day. */
export interface DayEventSegments<TEvent> {
  readonly dayKey: string
  /** Start of the civil day. */
  readonly start: Date
  readonly end: Date
  readonly segments: readonly EventSegment<TEvent>[]
}

export interface EventsApi<TEvent> {
  /** Valid events sorted by start, longer first, then id. */
  readonly getEvents: () => readonly EventModel<TEvent>[]
  readonly getEvent: (id: string) => EventModel<TEvent> | undefined
  readonly getEventIssues: () => readonly EventIssue<TEvent>[]
  /** Events intersecting the visible `fetch` range. */
  readonly getVisibleEvents: () => readonly EventModel<TEvent>[]
  /** Events intersecting the civil day that contains `date`. */
  readonly getEventsForDate: (date: Date) => readonly EventModel<TEvent>[]
  /** Events intersecting the half-open range. */
  readonly getEventsInRange: (range: DateRange) => readonly EventModel<TEvent>[]
  /** One segment per intersecting event, clipped to the range. */
  readonly getEventSegments: (range: DateRange) => readonly EventSegment<TEvent>[]
  /** Segments split at civil-day boundaries for every day that intersects the range. */
  readonly getDailyEventSegments: (range: DateRange) => readonly DayEventSegments<TEvent>[]
}
