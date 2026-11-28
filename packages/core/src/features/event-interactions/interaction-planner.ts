import {
  dateFromInstant,
  instantFromDate,
  instantFromEpochMilliseconds,
  type Instant,
} from '@day-kit/date-engine'
import type { CalendarContext } from '../../types/context-types'
import type { EventModel } from '../event-management/event-types'
import {
  addMinutes,
  allDayEndFor,
  civilDay,
  dayStart,
  shiftByDays,
  snapInstant,
} from './interaction-time'
import type {
  EventChangeKind,
  EventChangeProposal,
  EventCreateProposal,
  EventInteractionOptions,
  EventTiming,
} from './interaction-types'

export interface Interval {
  readonly start: Instant
  readonly end: Instant
}

/** A computed proposal and the built-in rule it breaks, if any (no hooks, no callbacks). */
export interface Plan<TProposal> {
  readonly proposal: TProposal
  readonly error: string | undefined
}

const defaultSnapMinutes = 30
const defaultTimedDurationMinutes = 60

export function toTiming(interval: Interval, allDay: boolean): EventTiming {
  return { start: dateFromInstant(interval.start), end: dateFromInstant(interval.end), allDay }
}

/** Computes proposals without calling validation hooks or callbacks. */
export interface Planner<TEvent> {
  readonly snapMinutes: () => number
  /** Snaps an instant to the nearest snap boundary on the local wall clock. */
  readonly snap: (instant: Instant) => Instant
  /** Timed target: the event (or its grab point) moves to `instant`; all-day events become timed. */
  readonly moveToInstant: (
    event: EventModel<TEvent>,
    instant: Instant,
    grabMinutes: number,
    snap: boolean,
  ) => Plan<EventChangeProposal<TEvent>>
  /** Day target: timed events keep their wall-clock time, all-day events their day count. */
  readonly moveToDay: (
    event: EventModel<TEvent>,
    day: Instant,
    toAllDay: boolean | undefined,
  ) => Plan<EventChangeProposal<TEvent>>
  /** An explicit target start, optionally switching between timed and all-day. */
  readonly moveTo: (
    event: EventModel<TEvent>,
    start: Instant,
    allDay: boolean,
    snap: boolean,
  ) => Plan<EventChangeProposal<TEvent>>
  readonly moveBy: (
    event: EventModel<TEvent>,
    days: number,
    minutes: number,
    snap: boolean,
  ) => Plan<EventChangeProposal<TEvent>>
  readonly resize: (
    event: EventModel<TEvent>,
    edges: { readonly start?: Instant; readonly end?: Instant },
    snap: boolean,
  ) => Plan<EventChangeProposal<TEvent>>
  /** A day-granular edge: the end edge includes `day`, the start edge begins at it. */
  readonly resizeToDay: (
    event: EventModel<TEvent>,
    edge: 'start' | 'end',
    day: Instant,
  ) => Plan<EventChangeProposal<TEvent>>
  readonly create: (
    start: Instant,
    end: Instant,
    allDay: boolean,
    snap: boolean,
  ) => Plan<EventCreateProposal>
}

/**
 * Turns gestures into proposals: snapping, wall-clock preservation across DST, civil-day all-day
 * spans and built-in rules (positive duration, `minDate`/`maxDate`). Shared by the one-shot
 * operations and by interaction sessions, so both behave identically.
 */
export function createPlanner<TEvent>(
  context: CalendarContext<EventInteractionOptions<TEvent>>,
): Planner<TEvent> {
  function snapMinutes(): number {
    const options = context.getOptions()
    return options.snapDurationMinutes ?? options.slotDurationMinutes ?? defaultSnapMinutes
  }

  function snapIf(instant: Instant, enabled: boolean): Instant {
    return enabled ? snapInstant(context, instant, snapMinutes()) : instant
  }

  function shiftDay(instant: Instant, days: number): Instant {
    return dayStart(context, context.engine.add(civilDay(context, instant), { days }))
  }

  function eventInterval(event: EventModel<TEvent>): Interval {
    return { start: instantFromDate(event.start), end: instantFromDate(event.end) }
  }

  /** Whole civil days covering `[start, end)`, at least one. */
  function allDayInterval(start: Instant, end: Instant): Interval {
    const first = dayStart(context, civilDay(context, start))
    const last = allDayEndFor(context, end)
    if (last > first) return { start: first, end: last }
    return { start: first, end: allDayEndFor(context, instantFromEpochMilliseconds(first + 1)) }
  }

  function ruleError(interval: Interval): string | undefined {
    if (interval.end <= interval.start) return 'invalid-duration'
    const { minDay, maxDay } = context.getSettings()
    if (minDay !== undefined && interval.start < dayStart(context, minDay)) return 'out-of-bounds'
    if (
      maxDay !== undefined &&
      interval.end > dayStart(context, context.engine.add(maxDay, { days: 1 }))
    ) {
      return 'out-of-bounds'
    }
    return undefined
  }

  function change(
    kind: EventChangeKind,
    event: EventModel<TEvent>,
    interval: Interval,
    allDay: boolean,
  ): Plan<EventChangeProposal<TEvent>> {
    return {
      proposal: {
        kind,
        eventId: event.id,
        event,
        original: event.original,
        previous: { start: event.start, end: event.end, allDay: event.allDay },
        proposed: toTiming(interval, allDay),
      },
      error: ruleError(interval),
    }
  }

  function timedDurationMinutes(event: EventModel<TEvent>): number {
    if (!event.allDay) return event.durationMinutes
    return context.getOptions().defaultTimedEventDurationMinutes ?? defaultTimedDurationMinutes
  }

  function moveToInstant(
    event: EventModel<TEvent>,
    instant: Instant,
    grabMinutes: number,
    snap: boolean,
  ) {
    const start = snapIf(addMinutes(instant, -grabMinutes), snap)
    return change(
      'move',
      event,
      { start, end: addMinutes(start, timedDurationMinutes(event)) },
      false,
    )
  }

  function resize(
    event: EventModel<TEvent>,
    edges: { readonly start?: Instant; readonly end?: Instant },
    snap: boolean,
  ) {
    const current = eventInterval(event)
    if (event.allDay) {
      const interval = {
        start:
          edges.start === undefined
            ? current.start
            : dayStart(context, civilDay(context, edges.start)),
        end: edges.end === undefined ? current.end : allDayEndFor(context, edges.end),
      }
      return change('resize', event, interval, true)
    }
    const interval = {
      start: edges.start === undefined ? current.start : snapIf(edges.start, snap),
      end: edges.end === undefined ? current.end : snapIf(edges.end, snap),
    }
    return change('resize', event, interval, false)
  }

  return {
    snapMinutes,
    snap: (instant) => snapIf(instant, true),
    moveToInstant,

    moveToDay(event, day, toAllDay) {
      const current = eventInterval(event)
      const days = context.engine.until(
        civilDay(context, current.start),
        civilDay(context, day),
        'days',
      )
      if (toAllDay === true && !event.allDay)
        return change('move', event, allDayInterval(day, day), true)
      if (event.allDay) {
        return change(
          'move',
          event,
          { start: shiftDay(current.start, days), end: shiftDay(current.end, days) },
          true,
        )
      }
      const start = shiftByDays(context, current.start, days)
      return change('move', event, { start, end: addMinutes(start, event.durationMinutes) }, false)
    },

    moveTo(event, start, allDay, snap) {
      if (!allDay) return moveToInstant(event, start, 0, snap)
      const current = eventInterval(event)
      const dayCount = event.allDay
        ? context.engine.until(
            civilDay(context, current.start),
            civilDay(context, current.end),
            'days',
          )
        : 1
      const first = civilDay(context, start)
      const interval = {
        start: dayStart(context, first),
        end: dayStart(context, context.engine.add(first, { days: Math.max(dayCount, 1) })),
      }
      return change('move', event, interval, true)
    },

    moveBy(event, days, minutes, snap) {
      const current = eventInterval(event)
      if (event.allDay) {
        return change(
          'move',
          event,
          { start: shiftDay(current.start, days), end: shiftDay(current.end, days) },
          true,
        )
      }
      const start = snapIf(addMinutes(shiftByDays(context, current.start, days), minutes), snap)
      return change('move', event, { start, end: addMinutes(start, event.durationMinutes) }, false)
    },

    resize,

    resizeToDay(event, edge, day) {
      const target = civilDay(context, day)
      if (edge === 'start') return resize(event, { start: dayStart(context, target) }, false)
      return resize(
        event,
        { end: dayStart(context, context.engine.add(target, { days: 1 })) },
        false,
      )
    },

    create(start, end, allDay, snap) {
      const first = start <= end ? start : end
      const last = start <= end ? end : start
      const interval = allDay
        ? allDayInterval(first, last)
        : { start: snapIf(first, snap), end: snapIf(last, snap) }
      return {
        proposal: {
          ...toTiming(interval, allDay),
          durationMinutes: (interval.end - interval.start) / 60_000,
        },
        error: ruleError(interval),
      }
    },
  }
}
