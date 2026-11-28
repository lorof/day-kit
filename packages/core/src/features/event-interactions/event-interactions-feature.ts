import {
  dateFromInstant,
  instantFromDate,
  instantFromEpochMilliseconds,
  type Instant,
} from '@day-kit/date-engine'
import { defineFeature } from '../../calendar/define-feature'
import { validatePositiveInteger } from '../../models/view-steps'
import type { CalendarContext, StateSliceDefinition } from '../../types/context-types'
import type { CalendarFeature, StaticFeatureTypes } from '../../types/feature-types'
import type { StateChange } from '../../types/state-types'
import type { EventsFeatureTypes } from '../event-management/events-feature'
import { createPlanner, type Plan } from './interaction-planner'
import { civilDay, dayStart } from './interaction-time'
import type {
  EventChangeProposal,
  EventCreateProposal,
  EventInteractionOptions,
  EventInteractionPreview,
  EventInteractionsApi,
  EventInteractionState,
  InteractionKind,
  InteractionPosition,
  InteractionResult,
  InteractionSession,
  ValidationResult,
} from './interaction-types'

export type EventInteractionsFeatureTypes<TEvent> = StaticFeatureTypes<{
  options: EventInteractionOptions<TEvent>
  state: EventInteractionState
  api: EventInteractionsApi<TEvent>
}>

type InteractionContext<TEvent> = CalendarContext<EventInteractionOptions<TEvent>>

interface SelectedEventOptions {
  onEventSelect?(eventId: string | null, change: StateChange): void
}

const selectedEventSlice: StateSliceDefinition<string | null, string | null, SelectedEventOptions> =
  {
    key: 'selectedEventId',
    getInitial: () => null,
    decode: (value) => value,
    encode: (value) => value,
    equals: (a, b) => a === b,
    notify(value, change, options) {
      options.onEventSelect?.(value, change)
    },
  }

/** Internal preview: instants instead of Dates (design decision: native Date ownership). */
interface PreviewState {
  readonly kind: InteractionKind
  readonly eventId: string | null
  readonly start: number
  readonly end: number
  readonly allDay: boolean
  readonly valid: boolean
  readonly reason: string | undefined
}

function samePreview(a: PreviewState | null, b: PreviewState | null): boolean {
  if (a === null || b === null) return a === b
  return (
    a.kind === b.kind &&
    a.eventId === b.eventId &&
    a.start === b.start &&
    a.end === b.end &&
    a.allDay === b.allDay &&
    a.valid === b.valid &&
    a.reason === b.reason
  )
}

const interactionPreviewSlice: StateSliceDefinition<
  EventInteractionPreview | null,
  PreviewState | null
> = {
  key: 'interactionPreview',
  getInitial: () => null,
  decode: (value) =>
    value === null
      ? null
      : {
          kind: value.kind,
          eventId: value.eventId,
          start: instantFromDate(value.start, 'interactionPreview.start'),
          end: instantFromDate(value.end, 'interactionPreview.end'),
          allDay: value.allDay,
          valid: value.valid,
          reason: value.reason,
        },
  encode: (value) => {
    if (value === null) return null
    const preview = {
      kind: value.kind,
      eventId: value.eventId,
      start: dateFromInstant(instantFromEpochMilliseconds(value.start)),
      end: dateFromInstant(instantFromEpochMilliseconds(value.end)),
      allDay: value.allDay,
      valid: value.valid,
    }
    return value.reason === undefined ? preview : { ...preview, reason: value.reason }
  },
  equals: samePreview,
}

function rejected<TProposal>(reason: string, proposal?: TProposal): InteractionResult<TProposal> {
  return proposal === undefined
    ? { accepted: false, reason }
    : { accepted: false, reason, proposal }
}

/** Built-in rules first, then the validation hook. Never calls callbacks. */
function evaluate<TProposal>(
  plan: Plan<TProposal>,
  validate: ((proposal: TProposal) => ValidationResult) | undefined,
): InteractionResult<TProposal> {
  if (plan.error !== undefined) return rejected(plan.error, plan.proposal)
  const verdict = validate?.(plan.proposal) ?? true
  if (verdict === true) return { accepted: true, proposal: plan.proposal }
  return rejected(typeof verdict === 'string' ? verdict : 'rejected-by-validation', plan.proposal)
}

/** Evaluates and, when accepted, reports through the callback. */
function finalize<TProposal>(
  plan: Plan<TProposal>,
  validate: ((proposal: TProposal) => ValidationResult) | undefined,
  notify: ((proposal: TProposal) => void) | undefined,
): InteractionResult<TProposal> {
  const result = evaluate(plan, validate)
  if (result.accepted) notify?.(result.proposal)
  return result
}

function positionInstant(position: InteractionPosition): Instant {
  return 'instant' in position
    ? instantFromDate(position.instant, 'position.instant')
    : instantFromDate(position.day, 'position.day')
}

function createInteractionsApi<TEvent>(
  context: InteractionContext<TEvent>,
  events: CalendarFeature<EventsFeatureTypes<TEvent>>,
): EventInteractionsApi<TEvent> {
  const planner = createPlanner(context)
  const getEvent = (eventId: string) => context.getFeatureApi(events).getEvent(eventId)
  const snapOf = (options: { readonly snap?: boolean } | undefined) => options?.snap !== false
  let activeSession: object | undefined

  const changeCallbacks = () => {
    const options = context.getOptions()
    return { validate: options.validateEventChange, notify: options.onEventChange }
  }

  function publishPreview(
    kind: InteractionKind,
    eventId: string | null,
    result: InteractionResult<unknown>,
    timing: { start: Date; end: Date; allDay: boolean } | undefined,
  ): void {
    const preview: PreviewState | null =
      timing === undefined
        ? null
        : {
            kind,
            eventId,
            start: timing.start.getTime(),
            end: timing.end.getTime(),
            allDay: timing.allDay,
            valid: result.accepted,
            reason: result.accepted ? undefined : result.reason,
          }
    context.updateSlices({ interactionPreview: preview }, 'interaction-preview')
  }

  /**
   * A session keeps the last plan; `update` evaluates it for the preview (hooks run, callbacks do
   * not), `commit` finalizes it. Starting a new session ends the previous one.
   */
  function createSession<TProposal>(
    kind: InteractionKind,
    eventId: string | null,
    planFor: (position: InteractionPosition) => Plan<TProposal>,
    timingOf: (proposal: TProposal) => { start: Date; end: Date; allDay: boolean },
    callbacks: () => {
      validate: ((proposal: TProposal) => ValidationResult) | undefined
      notify: ((proposal: TProposal) => void) | undefined
    },
  ): InteractionSession<TProposal> {
    let lastPlan: Plan<TProposal> | undefined
    const session: InteractionSession<TProposal> = {
      kind,
      update(position) {
        if (activeSession !== session) return rejected('session-ended')
        lastPlan = planFor(position)
        const result = evaluate(lastPlan, callbacks().validate)
        publishPreview(kind, eventId, result, timingOf(lastPlan.proposal))
        return result
      },
      commit() {
        if (activeSession !== session) return rejected('session-ended')
        activeSession = undefined
        context.updateSlices({ interactionPreview: null }, 'interaction-preview')
        if (lastPlan === undefined) return rejected('no-position')
        const { validate, notify } = callbacks()
        return finalize(lastPlan, validate, notify)
      },
      cancel() {
        if (activeSession !== session) return
        activeSession = undefined
        context.updateSlices({ interactionPreview: null }, 'interaction-preview')
      },
    }
    activeSession = session
    return session
  }

  const proposedTiming = (proposal: EventChangeProposal<TEvent>) => proposal.proposed

  return {
    moveEvent(eventId, target, options) {
      const event = getEvent(eventId)
      if (event === undefined) return rejected('unknown-event')
      const plan = planner.moveTo(
        event,
        instantFromDate(target.start, 'target.start'),
        target.allDay ?? event.allDay,
        snapOf(options),
      )
      const { validate, notify } = changeCallbacks()
      return finalize(plan, validate, notify)
    },

    moveEventToDay(eventId, date) {
      const event = getEvent(eventId)
      if (event === undefined) return rejected('unknown-event')
      const { validate, notify } = changeCallbacks()
      return finalize(
        planner.moveToDay(event, instantFromDate(date, 'date'), undefined),
        validate,
        notify,
      )
    },

    moveEventBy(eventId, shift, options) {
      const event = getEvent(eventId)
      if (event === undefined) return rejected('unknown-event')
      const { validate, notify } = changeCallbacks()
      return finalize(
        planner.moveBy(event, shift.days ?? 0, shift.minutes ?? 0, snapOf(options)),
        validate,
        notify,
      )
    },

    resizeEvent(eventId, target, options) {
      const event = getEvent(eventId)
      if (event === undefined) return rejected('unknown-event')
      const edges = {
        ...(target.start === undefined
          ? {}
          : { start: instantFromDate(target.start, 'target.start') }),
        ...(target.end === undefined ? {} : { end: instantFromDate(target.end, 'target.end') }),
      }
      const { validate, notify } = changeCallbacks()
      return finalize(planner.resize(event, edges, snapOf(options)), validate, notify)
    },

    createEvent(draft, options) {
      const plan = planner.create(
        instantFromDate(draft.start, 'start'),
        instantFromDate(draft.end, 'end'),
        draft.allDay ?? false,
        snapOf(options),
      )
      const callbacks = context.getOptions()
      return finalize(plan, callbacks.validateEventCreate, callbacks.onEventCreate)
    },

    deleteEvent(eventId) {
      const event = getEvent(eventId)
      if (event === undefined) return rejected('unknown-event')
      const request = { eventId, event, original: event.original }
      context.getOptions().onEventDelete?.(request)
      return { accepted: true, proposal: request }
    },

    selectEvent(eventId) {
      if (eventId !== null && getEvent(eventId) === undefined) return
      context.updateSlices({ selectedEventId: eventId }, 'event-select')
    },

    clickEvent(eventId) {
      const event = getEvent(eventId)
      if (event !== undefined) context.getOptions().onEventClick?.(event)
    },

    clickDate(date) {
      const { timeZone, calendarSystem } = context.getSettings()
      const day = context.engine.toCalendarDate(
        instantFromDate(date, 'date'),
        timeZone,
        calendarSystem,
      )
      context.getOptions().onDateClick?.({
        date: context.getDayDate(day).date,
        dayKey: context.engine.toKey(day),
        fields: context.engine.getDateFields(day),
      })
    },

    selectTimeRange(range, options) {
      const plan = planner.create(
        instantFromDate(range.start, 'start'),
        instantFromDate(range.end, 'end'),
        false,
        snapOf(options),
      )
      const result = evaluate(
        {
          proposal: plan.proposal,
          error: plan.error === 'invalid-duration' ? plan.error : undefined,
        },
        undefined,
      )
      if (result.accepted) context.getOptions().onSlotSelect?.(plan.proposal)
      return result
    },

    beginEventMove(eventId, options) {
      const event = getEvent(eventId)
      if (event === undefined) return undefined
      const grab = options?.grabOffsetMinutes ?? 0
      return createSession(
        'move',
        eventId,
        (position) =>
          'instant' in position
            ? planner.moveToInstant(event, positionInstant(position), grab, true)
            : planner.moveToDay(event, positionInstant(position), position.allDay),
        proposedTiming,
        changeCallbacks,
      )
    },

    beginEventResize(eventId, edge = 'end') {
      const event = getEvent(eventId)
      if (event === undefined) return undefined
      return createSession(
        'resize',
        eventId,
        (position) => {
          const instant = positionInstant(position)
          if ('day' in position) return planner.resizeToDay(event, edge, instant)
          return planner.resize(
            event,
            edge === 'start' ? { start: instant } : { end: instant },
            true,
          )
        },
        proposedTiming,
        changeCallbacks,
      )
    },

    beginEventCreate(anchor) {
      const anchorInstant = positionInstant(anchor)
      const allDay = 'day' in anchor
      return createSession<EventCreateProposal>(
        'create',
        null,
        (position) => {
          const instant = positionInstant(position)
          if (allDay) {
            // Day cells are inclusive: the later day is part of the new event.
            const first = Math.min(anchorInstant, instant)
            const lastDay = civilDay(
              context,
              instantFromEpochMilliseconds(Math.max(anchorInstant, instant)),
            )
            const end = dayStart(context, context.engine.add(lastDay, { days: 1 }))
            return planner.create(instantFromEpochMilliseconds(first), end, true, false)
          }
          const end =
            instant === anchorInstant
              ? instantFromEpochMilliseconds(instant + planner.snapMinutes() * 60_000)
              : instant
          return planner.create(anchorInstant, end, false, true)
        },
        (proposal) => proposal,
        () => {
          const options = context.getOptions()
          return { validate: options.validateEventCreate, notify: options.onEventCreate }
        },
      )
    },

    getPreviewInColumn(column) {
      const preview = context.getSliceValue('interactionPreview') as PreviewState | null
      if (preview === null || preview.allDay) return null
      const columnStart = column.start.getTime()
      const columnEnd = column.end.getTime()
      const start = Math.max(preview.start, columnStart)
      const end = Math.min(preview.end, columnEnd)
      if (end <= start) return null
      const publicPreview = interactionPreviewSlice.encode(preview, {
        settings: context.getSettings(),
      })
      if (publicPreview === null) return null
      return {
        preview: publicPreview,
        startOffsetMinutes: (start - columnStart) / 60_000,
        durationMinutes: (end - start) / 60_000,
        continuesBefore: preview.start < columnStart,
        continuesAfter: preview.end > columnEnd,
      }
    },

    getPreviewInRow(days) {
      const preview = context.getSliceValue('interactionPreview') as PreviewState | null
      if (preview === null || days.length === 0) return null
      const bounds = days.map((day) => {
        const start = instantFromDate(day.date)
        return {
          start,
          end: dayStart(context, context.engine.add(civilDay(context, start), { days: 1 })),
        }
      })
      const covered = bounds.flatMap((day, index) =>
        day.start < Math.max(preview.end, preview.start + 1) && day.end > preview.start
          ? [index]
          : [],
      )
      const first = covered[0]
      const last = covered[covered.length - 1]
      if (first === undefined || last === undefined) return null
      const publicPreview = interactionPreviewSlice.encode(preview, {
        settings: context.getSettings(),
      })
      if (publicPreview === null) return null
      return { preview: publicPreview, startColumn: first, columnSpan: last - first + 1 }
    },

    snapDate: (date) => dateFromInstant(planner.snap(instantFromDate(date, 'date'))),
  }
}

/**
 * Headless event interactions over an events feature. One-shot operations and gesture sessions
 * produce proposals for the consumer to apply; no DOM, pointer or drag-and-drop handling in core.
 */
export function eventInteractionsFeature<TEvent>(
  events: CalendarFeature<EventsFeatureTypes<TEvent>>,
): CalendarFeature<EventInteractionsFeatureTypes<TEvent>> {
  return defineFeature<EventInteractionsFeatureTypes<TEvent>>({
    name: 'event-interactions',
    dependencies: [events],
    slices: [selectedEventSlice, interactionPreviewSlice],
    validateOptions(options) {
      validatePositiveInteger(options.snapDurationMinutes, 'snapDurationMinutes')
      validatePositiveInteger(
        options.defaultTimedEventDurationMinutes,
        'defaultTimedEventDurationMinutes',
      )
    },
    createApi: (context) => createInteractionsApi<TEvent>(context, events),
  })
}
