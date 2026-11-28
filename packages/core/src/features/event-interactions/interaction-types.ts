import type { CalendarDateFields } from '@day-kit/date-engine'
import type { StateChange } from '../../types/state-types'
import type { EventModel } from '../event-management/event-types'

/** Start, exclusive end and all-day flag of an event. */
export interface EventTiming {
  readonly start: Date
  readonly end: Date
  readonly allDay: boolean
}

export type EventChangeKind = 'move' | 'resize'

/**
 * A proposed change to an existing event. The library never mutates consumer events:
 * apply the proposal to your data (and persist, sync or roll back) yourself.
 */
export interface EventChangeProposal<TEvent> {
  readonly kind: EventChangeKind
  readonly eventId: string
  readonly event: EventModel<TEvent>
  readonly original: TEvent
  readonly previous: EventTiming
  readonly proposed: EventTiming
}

/** A proposed new event (e.g. from dragging across empty slots). */
export interface EventCreateProposal extends EventTiming {
  readonly durationMinutes: number
}

export interface EventDeleteRequest<TEvent> {
  readonly eventId: string
  readonly event: EventModel<TEvent>
  readonly original: TEvent
}

export interface DateClickInfo {
  /** Start of the clicked civil day. */
  readonly date: Date
  readonly dayKey: string
  readonly fields: CalendarDateFields
}

export interface SlotSelection {
  readonly start: Date
  readonly end: Date
  readonly allDay: boolean
  readonly durationMinutes: number
}

/** `true` accepts; `false` or a message rejects. */
export type ValidationResult = boolean | string

export type InteractionResult<TProposal> =
  | { readonly accepted: true; readonly proposal: TProposal }
  | { readonly accepted: false; readonly reason: string; readonly proposal?: TProposal }

export interface InteractionOptions {
  /** Snap after resolving: `false` keeps exact instants. Default: true. */
  readonly snap?: boolean
}

export interface EventInteractionOptions<TEvent> {
  /** Shared with the time grid. Default: `slotDurationMinutes`, else 30. */
  readonly snapDurationMinutes?: number | undefined
  readonly slotDurationMinutes?: number | undefined
  /** Duration given to all-day events moved into a timed slot. Default: 60. */
  readonly defaultTimedEventDurationMinutes?: number | undefined
  readonly validateEventCreate?: ((proposal: EventCreateProposal) => ValidationResult) | undefined
  /** Validates moves and resizes (`proposal.kind`). */
  readonly validateEventChange?:
    ((proposal: EventChangeProposal<TEvent>) => ValidationResult) | undefined
  readonly onEventCreate?: ((proposal: EventCreateProposal) => void) | undefined
  readonly onEventChange?: ((proposal: EventChangeProposal<TEvent>) => void) | undefined
  readonly onEventDelete?: ((request: EventDeleteRequest<TEvent>) => void) | undefined
  readonly onEventSelect?: ((eventId: string | null, change: StateChange) => void) | undefined
  readonly onEventClick?: ((event: EventModel<TEvent>) => void) | undefined
  readonly onDateClick?: ((info: DateClickInfo) => void) | undefined
  readonly onSlotSelect?: ((selection: SlotSelection) => void) | undefined
}

/**
 * A semantic pointer position. Consumers translate pixels into one of these; the library does the
 * calendar work (snapping, wall-clock preservation, validation).
 * - `instant`: a moment in a time grid (see `getTimeGridInstant(column, offsetMinutes)`).
 * - `day`: a civil day cell; `allDay: true` targets an all-day row (converts timed events).
 */
export type InteractionPosition =
  { readonly instant: Date } | { readonly day: Date; readonly allDay?: boolean }

export type InteractionKind = 'move' | 'resize' | 'create'

/** The live preview of an active interaction session (a state slice). */
export interface EventInteractionPreview {
  readonly kind: InteractionKind
  /** The affected event; null when creating. */
  readonly eventId: string | null
  readonly start: Date
  readonly end: Date
  readonly allDay: boolean
  /** Whether committing now would be accepted (built-in rules and validation hooks). */
  readonly valid: boolean
  readonly reason?: string
}

/** One interaction gesture: update with positions, then commit or cancel. Only one is active. */
export interface InteractionSession<TProposal> {
  readonly kind: InteractionKind
  /** Recomputes the proposal for a position and publishes it as `interactionPreview`. */
  readonly update: (position: InteractionPosition) => InteractionResult<TProposal>
  /** Validates and reports the last proposal (`onEventChange` / `onEventCreate`); clears the preview. */
  readonly commit: () => InteractionResult<TProposal>
  /** Clears the preview without reporting anything. */
  readonly cancel: () => void
}

/** Where a preview falls inside a time-grid column (elapsed minutes from the column start). */
export interface ColumnPreviewPlacement {
  readonly preview: EventInteractionPreview
  readonly startOffsetMinutes: number
  readonly durationMinutes: number
  readonly continuesBefore: boolean
  readonly continuesAfter: boolean
}

/** Where a preview falls inside a row of day cells. */
export interface RowPreviewPlacement {
  readonly preview: EventInteractionPreview
  readonly startColumn: number
  readonly columnSpan: number
}

export interface EventInteractionState {
  /** The selected event id (controllable like any state slice). */
  readonly selectedEventId: string | null
  /** The preview of the active interaction session, or null. */
  readonly interactionPreview: EventInteractionPreview | null
}

export interface EventMoveTarget {
  readonly start: Date
  /** Change between timed and all-day. Default: keep. */
  readonly allDay?: boolean
}

export interface EventShift {
  /** Calendar days; timed events keep their wall-clock time across DST. */
  readonly days?: number
  /** Elapsed minutes. */
  readonly minutes?: number
}

export interface EventResizeTarget {
  readonly start?: Date
  readonly end?: Date
}

export interface EventInteractionsApi<TEvent> {
  readonly moveEvent: (
    eventId: string,
    target: EventMoveTarget,
    options?: InteractionOptions,
  ) => InteractionResult<EventChangeProposal<TEvent>>
  readonly moveEventBy: (
    eventId: string,
    shift: EventShift,
    options?: InteractionOptions,
  ) => InteractionResult<EventChangeProposal<TEvent>>
  /**
   * Moves an event to the civil day that contains `date` (e.g. a drop target cell).
   * Timed events keep their wall-clock time and duration; all-day events keep their day count.
   */
  readonly moveEventToDay: (
    eventId: string,
    date: Date,
  ) => InteractionResult<EventChangeProposal<TEvent>>
  readonly resizeEvent: (
    eventId: string,
    target: EventResizeTarget,
    options?: InteractionOptions,
  ) => InteractionResult<EventChangeProposal<TEvent>>
  readonly createEvent: (
    draft: { readonly start: Date; readonly end: Date; readonly allDay?: boolean },
    options?: InteractionOptions,
  ) => InteractionResult<EventCreateProposal>
  readonly deleteEvent: (eventId: string) => InteractionResult<EventDeleteRequest<TEvent>>
  readonly selectEvent: (eventId: string | null) => void
  readonly clickEvent: (eventId: string) => void
  readonly clickDate: (date: Date) => void
  readonly selectTimeRange: (
    range: { readonly start: Date; readonly end: Date },
    options?: InteractionOptions,
  ) => InteractionResult<SlotSelection>
  /**
   * Starts moving an event. `grabOffsetMinutes` is where the pointer holds the event (elapsed
   * minutes after its start), so time-grid moves keep that point under the pointer.
   */
  readonly beginEventMove: (
    eventId: string,
    options?: { readonly grabOffsetMinutes?: number },
  ) => InteractionSession<EventChangeProposal<TEvent>> | undefined
  /** Starts resizing one edge of an event. */
  readonly beginEventResize: (
    eventId: string,
    edge?: 'start' | 'end',
  ) => InteractionSession<EventChangeProposal<TEvent>> | undefined
  /** Starts creating an event from an anchor position (drag across empty slots or days). */
  readonly beginEventCreate: (
    anchor: InteractionPosition,
  ) => InteractionSession<EventCreateProposal>
  /** The active session's preview inside a time-grid column (timed previews only). */
  readonly getPreviewInColumn: (column: {
    readonly start: Date
    readonly end: Date
  }) => ColumnPreviewPlacement | null
  /** The active session's preview inside a row of day cells. */
  readonly getPreviewInRow: (days: readonly { readonly date: Date }[]) => RowPreviewPlacement | null
  /** Snaps an instant to the nearest snap boundary on the local wall clock. */
  readonly snapDate: (date: Date) => Date
}
