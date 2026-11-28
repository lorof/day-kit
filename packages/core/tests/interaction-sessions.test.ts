import { describe, expect, it, vi } from 'vitest'
import {
  createCalendar,
  dayViewFeature,
  eventInteractionsFeature,
  eventsFeature,
  timeGridFeature,
  weekViewFeature,
  type CalendarEvent,
  type EventChangeProposal,
  type EventCreateProposal,
} from '../src/index'
import { engine, iso } from './helpers'

const events = eventsFeature()
const interactions = eventInteractionsFeature(events)
const features = [dayViewFeature, weekViewFeature, timeGridFeature, events, interactions] as const
const at = (value: string) => new Date(value)

const sample: CalendarEvent[] = [
  { id: 'meeting', start: at('2026-06-03T09:00:00Z'), end: at('2026-06-03T10:30:00Z') },
  {
    id: 'offsite',
    start: at('2026-06-04T00:00:00Z'),
    end: at('2026-06-06T00:00:00Z'),
    allDay: true,
  },
]

function create(extra: Record<string, unknown> = {}) {
  return createCalendar({
    dateEngine: engine,
    features,
    events: sample,
    snapDurationMinutes: 15,
    weekStartsOn: 1,
    initialState: { date: at('2026-06-03T12:00:00Z'), view: 'week' },
    ...extra,
  })
}

describe('move sessions', () => {
  it('keeps the grab point under the pointer, snaps and previews without callbacks', () => {
    const onEventChange = vi.fn<(proposal: EventChangeProposal<CalendarEvent>) => void>()
    const calendar = create({ onEventChange })
    // Grabbed 30 minutes below the start; pointer at 14:37 → start 14:07 → snapped 14:00.
    const session = calendar.beginEventMove('meeting', { grabOffsetMinutes: 30 })
    const result = session?.update({ instant: at('2026-06-03T14:37:00Z') })
    expect(result?.accepted && iso(result.proposal.proposed.start)).toBe('2026-06-03T14:00:00.000Z')
    expect(calendar.getState().interactionPreview).toMatchObject({
      kind: 'move',
      eventId: 'meeting',
      valid: true,
      allDay: false,
    })
    expect(iso(calendar.getState().interactionPreview?.start ?? new Date(0))).toBe(
      '2026-06-03T14:00:00.000Z',
    )
    expect(onEventChange).not.toHaveBeenCalled()

    const committed = session?.commit()
    expect(committed?.accepted).toBe(true)
    expect(onEventChange).toHaveBeenCalledTimes(1)
    expect(calendar.getState().interactionPreview).toBeNull()
    expect(session?.update({ instant: at('2026-06-03T15:00:00Z') })).toMatchObject({
      accepted: false,
      reason: 'session-ended',
    })
  })

  it('accepts fractional grab offsets from pointer positions', () => {
    const calendar = create()
    const result = calendar
      .beginEventMove('meeting', { grabOffsetMinutes: 12.3456 })
      ?.update({ instant: at('2026-06-03T14:37:00Z') })
    expect(result?.accepted && iso(result.proposal.proposed.start)).toBe('2026-06-03T14:30:00.000Z')
  })

  it('validates live and reports the reason in the preview', () => {
    const onEventChange = vi.fn()
    const calendar = create({
      onEventChange,
      validateEventChange: (proposal: EventChangeProposal<CalendarEvent>) =>
        proposal.proposed.start.getUTCHours() >= 18 ? 'After hours' : true,
    })
    const session = calendar.beginEventMove('meeting')
    session?.update({ instant: at('2026-06-03T19:00:00Z') })
    expect(calendar.getState().interactionPreview).toMatchObject({
      valid: false,
      reason: 'After hours',
    })
    expect(session?.commit()).toMatchObject({ accepted: false, reason: 'After hours' })
    expect(onEventChange).not.toHaveBeenCalled()
  })

  it('moves to days, keeping wall-clock time, and into the all-day row', () => {
    const calendar = create()
    const session = calendar.beginEventMove('meeting')
    const toDay = session?.update({ day: at('2026-06-05T00:00:00Z') })
    expect(toDay?.accepted && iso(toDay.proposal.proposed.start)).toBe('2026-06-05T09:00:00.000Z')
    const toAllDay = session?.update({ day: at('2026-06-05T00:00:00Z'), allDay: true })
    expect(toAllDay?.accepted && toAllDay.proposal.proposed).toMatchObject({ allDay: true })
    session?.cancel()
    expect(calendar.getState().interactionPreview).toBeNull()
  })
})

describe('resize sessions', () => {
  it('resizes either edge of timed and all-day events', () => {
    const calendar = create()
    const end = calendar
      .beginEventResize('meeting', 'end')
      ?.update({ instant: at('2026-06-03T11:52:00Z') })
    expect(end?.accepted && iso(end.proposal.proposed.end)).toBe('2026-06-03T11:45:00.000Z')
    const start = calendar
      .beginEventResize('meeting', 'start')
      ?.update({ instant: at('2026-06-03T11:00:00Z') })
    expect(start).toMatchObject({ accepted: false, reason: 'invalid-duration' })
    const allDay = calendar
      .beginEventResize('offsite', 'end')
      ?.update({ day: at('2026-06-07T12:00:00Z') })
    expect(allDay?.accepted && iso(allDay.proposal.proposed.end)).toBe('2026-06-08T00:00:00.000Z')
  })
})

describe('create sessions', () => {
  it('creates timed events from a drag in either direction', () => {
    const onEventCreate = vi.fn<(proposal: EventCreateProposal) => void>()
    const calendar = create({ onEventCreate })
    const session = calendar.beginEventCreate({ instant: at('2026-06-03T15:00:00Z') })
    session.update({ instant: at('2026-06-03T13:20:00Z') })
    expect(calendar.getState().interactionPreview).toMatchObject({ kind: 'create', eventId: null })
    session.commit()
    expect(onEventCreate.mock.calls[0]?.[0]).toMatchObject({
      start: at('2026-06-03T13:15:00Z'),
      end: at('2026-06-03T15:00:00Z'),
    })

    const click = calendar.beginEventCreate({ instant: at('2026-06-03T09:00:00Z') })
    const result = click.update({ instant: at('2026-06-03T09:00:00Z') })
    expect(result.accepted && result.proposal.durationMinutes).toBe(15)
  })

  it('creates all-day events across day cells', () => {
    const calendar = create()
    const session = calendar.beginEventCreate({ day: at('2026-06-10T00:00:00Z') })
    const result = session.update({ day: at('2026-06-08T00:00:00Z') })
    expect(
      result.accepted && [
        iso(result.proposal.start),
        iso(result.proposal.end),
        result.proposal.allDay,
      ],
    ).toEqual(['2026-06-08T00:00:00.000Z', '2026-06-11T00:00:00.000Z', true])
  })

  it('allows one active session at a time', () => {
    const calendar = create()
    const first = calendar.beginEventCreate({ instant: at('2026-06-03T09:00:00Z') })
    calendar.beginEventMove('meeting')
    expect(first.update({ instant: at('2026-06-03T10:00:00Z') })).toMatchObject({
      accepted: false,
      reason: 'session-ended',
    })
  })
})

describe('preview placement', () => {
  it('places the preview in time-grid columns and day rows', () => {
    const calendar = create()
    // Monday-first week of June 1, 2026: Wednesday is the third column.
    const [, , wednesday] = calendar.getTimeGrid().columns
    if (wednesday === undefined) throw new Error('no column')
    expect(calendar.getTimeGridInstant(wednesday, 600).toISOString()).toBe(
      '2026-06-03T10:00:00.000Z',
    )
    expect(calendar.getTimeGridInstant(wednesday, 5000).toISOString()).toBe(
      wednesday.end.toISOString(),
    )

    const session = calendar.beginEventMove('meeting')
    session?.update({ instant: calendar.getTimeGridInstant(wednesday, 600) })
    expect(calendar.getPreviewInColumn(wednesday)).toMatchObject({
      startOffsetMinutes: 600,
      durationMinutes: 90,
    })
    expect(calendar.getPreviewInRow(calendar.getWeekModel().days)).toMatchObject({
      startColumn: 2,
      columnSpan: 1,
    })

    session?.update({ day: at('2026-06-06T00:00:00Z'), allDay: true })
    expect(calendar.getPreviewInColumn(wednesday)).toBeNull()
    expect(calendar.getPreviewInRow(calendar.getWeekModel().days)).toMatchObject({
      startColumn: 5,
      columnSpan: 1,
    })
  })
})
