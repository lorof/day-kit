import {
  dateFromInstant,
  instantFromDate,
  isValidDate,
  type CalendarDate,
  type DateEngine,
  type Instant,
} from '@day-kit/date-engine'
import type { EventIssue, EventModel } from './event-types'

/** Resolved accessors (defaults applied). */
export interface ResolvedAccessors<TEvent> {
  readonly getId: (event: TEvent) => unknown
  readonly getStart: (event: TEvent) => unknown
  readonly getEnd: (event: TEvent) => unknown
  readonly getAllDay: (event: TEvent) => unknown
}

export interface NormalizedEvent<TEvent> {
  readonly id: string
  readonly start: Instant
  readonly end: Instant
  readonly allDay: boolean
  readonly model: EventModel<TEvent>
}

export interface NormalizedEvents<TEvent> {
  readonly events: readonly NormalizedEvent<TEvent>[]
  readonly byId: ReadonlyMap<string, NormalizedEvent<TEvent>>
  readonly issues: readonly EventIssue<TEvent>[]
}

export interface NormalizeEnvironment {
  readonly engine: DateEngine
  readonly timeZone: string
}

function readProperty(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (Reflect.get(value, key) as unknown)
    : undefined
}

/** Accessors for the conventional `{ id, start, end?, allDay? }` shape. */
export const defaultAccessors: ResolvedAccessors<unknown> = {
  getId: (event) => readProperty(event, 'id'),
  getStart: (event) => readProperty(event, 'start'),
  getEnd: (event) => readProperty(event, 'end'),
  getAllDay: (event) => readProperty(event, 'allDay'),
}

/**
 * All-day interval from civil days (design decision: all-day events): the day containing `start` through the day before
 * the exclusive end day. Never a fixed number of 24-hour blocks.
 */
function allDayInterval(
  environment: NormalizeEnvironment,
  start: Instant,
  end: Instant | undefined,
): { start: Instant; end: Instant } {
  const { engine, timeZone } = environment
  const dayStart = (day: CalendarDate) => engine.getDayStart(day, timeZone).instant
  const startDay = engine.toCalendarDate(start, timeZone, 'iso8601')
  let endDay = engine.add(startDay, { days: 1 })
  if (end !== undefined) {
    const endCivil = engine.toCalendarDate(end, timeZone, 'iso8601')
    const candidate = dayStart(endCivil) === end ? endCivil : engine.add(endCivil, { days: 1 })
    if (engine.compare(candidate, startDay) > 0) endDay = candidate
  }
  return { start: dayStart(startDay), end: dayStart(endDay) }
}

function compareEvents<TEvent>(a: NormalizedEvent<TEvent>, b: NormalizedEvent<TEvent>): number {
  if (a.start !== b.start) return a.start - b.start
  if (a.end !== b.end) return b.end - a.end
  if (a.id < b.id) return -1
  if (a.id > b.id) return 1
  return 0
}

/**
 * Validates and normalizes consumer events into immutable models, sorted deterministically
 * (start, longer first, id). Invalid events are reported as issues and excluded.
 */
export function normalizeEvents<TEvent>(
  input: readonly TEvent[],
  accessors: ResolvedAccessors<TEvent>,
  environment: NormalizeEnvironment,
): NormalizedEvents<TEvent> {
  const issues: EventIssue<TEvent>[] = []
  const byId = new Map<string, NormalizedEvent<TEvent>>()
  const events: NormalizedEvent<TEvent>[] = []

  input.forEach((event, index) => {
    const report = (kind: EventIssue<TEvent>['kind'], message: string, id?: string) => {
      issues.push(
        id === undefined ? { kind, index, event, message } : { kind, index, event, id, message },
      )
    }
    const rawId = accessors.getId(event)
    if (typeof rawId !== 'string' || rawId.length === 0) {
      report('missing-id', `Event at index ${index} has no string id.`)
      return
    }
    const id = rawId
    if (byId.has(id)) {
      report(
        'duplicate-id',
        `Event id "${id}" is used more than once; the first occurrence is kept.`,
        id,
      )
      return
    }
    const rawStart = accessors.getStart(event)
    if (!isValidDate(rawStart)) {
      report('invalid-start', `Event "${id}" has an invalid start Date.`, id)
      return
    }
    const rawEnd = accessors.getEnd(event)
    if (rawEnd !== undefined && rawEnd !== null && !isValidDate(rawEnd)) {
      report('invalid-end', `Event "${id}" has an invalid end Date.`, id)
      return
    }
    const start = instantFromDate(rawStart)
    const end = isValidDate(rawEnd) ? instantFromDate(rawEnd) : undefined
    if (end !== undefined && end < start) {
      report('negative-duration', `Event "${id}" ends before it starts.`, id)
      return
    }
    const allDay = accessors.getAllDay(event) === true
    const interval = allDay ? allDayInterval(environment, start, end) : { start, end: end ?? start }
    const model: EventModel<TEvent> = Object.freeze({
      id,
      original: event,
      start: dateFromInstant(interval.start),
      end: dateFromInstant(interval.end),
      allDay,
      durationMinutes: (interval.end - interval.start) / 60_000,
    })
    const normalized: NormalizedEvent<TEvent> = {
      id,
      start: interval.start,
      end: interval.end,
      allDay,
      model,
    }
    byId.set(id, normalized)
    events.push(normalized)
  })

  events.sort(compareEvents)
  return { events, byId, issues }
}
