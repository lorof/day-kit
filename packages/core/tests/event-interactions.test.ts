import { describe, expect, it, vi } from 'vitest'
import {
  createCalendar,
  dayViewFeature,
  eventInteractionsFeature,
  eventsFeature,
  monthViewFeature,
  type CalendarEvent,
  type EventChangeProposal,
} from '../src/index'
import { engine, iso } from './helpers'

const events = eventsFeature()
const interactions = eventInteractionsFeature(events)
const features = [monthViewFeature, dayViewFeature, events, interactions] as const
const at = (value: string) => new Date(value)

const sample: CalendarEvent[] = [
  { id: 'meeting', start: at('2026-03-05T14:00:00Z'), end: at('2026-03-05T15:30:00Z') },
  { id: 'trip', start: at('2026-03-10T05:00:00Z'), end: at('2026-03-12T04:00:00Z'), allDay: true },
]

function create(extra: Record<string, unknown> = {}) {
  return createCalendar({
    dateEngine: engine,
    features,
    events: sample,
    timeZone: 'America/New_York',
    snapDurationMinutes: 15,
    initialState: { date: at('2026-03-05T12:00:00Z'), view: 'month' },
    ...extra,
  })
}

describe('change proposals', () => {
  it('moves timed events with snapping and keeps their duration', () => {
    const onEventChange = vi.fn<(proposal: EventChangeProposal<CalendarEvent>) => void>()
    const calendar = create({ onEventChange })
    const result = calendar.moveEvent('meeting', { start: at('2026-03-06T15:07:00Z') })
    expect(result.accepted).toBe(true)
    const proposal = onEventChange.mock.calls[0]?.[0]
    if (proposal === undefined) throw new Error('onEventChange was not called')
    expect(proposal).toMatchObject({ kind: 'move', eventId: 'meeting', original: sample[0] })
    expect(iso(proposal.proposed.start)).toBe('2026-03-06T15:00:00.000Z')
    expect(iso(proposal.proposed.end)).toBe('2026-03-06T16:30:00.000Z')
    expect(iso(proposal.previous.start)).toBe('2026-03-05T14:00:00.000Z')
    // Consumer data is untouched.
    expect(iso(sample[0]?.start ?? new Date(0))).toBe('2026-03-05T14:00:00.000Z')
    expect(calendar.getEvent('meeting')?.start.getTime()).toBe(sample[0]?.start.getTime())
  })

  it('moves by calendar days keeping the wall-clock time across DST', () => {
    const calendar = create()
    // 09:00 EST on March 5 → 09:00 EDT on March 9 (after the March 8 transition).
    const before = {
      id: 'standup',
      start: at('2026-03-05T14:00:00Z'),
      end: at('2026-03-05T14:15:00Z'),
    }
    const withStandup = create({ events: [before] })
    const result = withStandup.moveEventBy('standup', { days: 4 })
    expect(result.accepted && iso(result.proposal.proposed.start)).toBe('2026-03-09T13:00:00.000Z')
    expect(calendar.moveEventBy('trip', { days: 1 }).accepted).toBe(true)
  })

  it('moves events to a target civil day keeping wall-clock time or day count', () => {
    const calendar = create({
      events: [
        ...sample,
        { id: 'standup', start: at('2026-03-05T14:00:00Z'), end: at('2026-03-05T14:15:00Z') },
      ],
    })
    // 09:00 EST on March 5 → 09:00 EDT on March 10, whatever time of the target day is passed.
    const timed = calendar.moveEventToDay('standup', at('2026-03-10T21:00:00Z'))
    expect(
      timed.accepted && [iso(timed.proposal.proposed.start), iso(timed.proposal.proposed.end)],
    ).toEqual(['2026-03-10T13:00:00.000Z', '2026-03-10T13:15:00.000Z'])
    const allDay = calendar.moveEventToDay('trip', at('2026-02-27T12:00:00Z'))
    expect(
      allDay.accepted && [iso(allDay.proposal.proposed.start), iso(allDay.proposal.proposed.end)],
    ).toEqual(['2026-02-27T05:00:00.000Z', '2026-03-01T05:00:00.000Z'])
    expect(calendar.moveEventToDay('missing', at('2026-03-10T12:00:00Z'))).toMatchObject({
      accepted: false,
      reason: 'unknown-event',
    })
  })

  it('moves all-day events by civil days and converts between timed and all-day', () => {
    const calendar = create()
    const allDay = calendar.moveEvent('trip', { start: at('2026-03-20T18:00:00Z') })
    expect(
      allDay.accepted && [iso(allDay.proposal.proposed.start), iso(allDay.proposal.proposed.end)],
    ).toEqual(['2026-03-20T04:00:00.000Z', '2026-03-22T04:00:00.000Z'])
    const toTimed = calendar.moveEvent('trip', { start: at('2026-03-20T13:00:00Z'), allDay: false })
    expect(toTimed.accepted && toTimed.proposal.proposed).toMatchObject({ allDay: false })
    expect(
      toTimed.accepted &&
        (toTimed.proposal.proposed.end.getTime() - toTimed.proposal.proposed.start.getTime()) /
          60_000,
    ).toBe(60)
  })

  it('resizes and rejects non-positive durations', () => {
    const calendar = create()
    const longer = calendar.resizeEvent('meeting', { end: at('2026-03-05T16:55:00Z') })
    expect(longer.accepted && iso(longer.proposal.proposed.end)).toBe('2026-03-05T17:00:00.000Z')
    const inverted = calendar.resizeEvent('meeting', { end: at('2026-03-05T13:00:00Z') })
    expect(inverted).toMatchObject({ accepted: false, reason: 'invalid-duration' })
    expect(calendar.resizeEvent('missing', { end: at('2026-03-05T13:00:00Z') })).toMatchObject({
      accepted: false,
      reason: 'unknown-event',
    })
  })

  it('applies validation hooks and bounds', () => {
    const onEventChange = vi.fn()
    const calendar = create({
      onEventChange,
      maxDate: at('2026-03-31T12:00:00Z'),
      validateEventChange: (proposal: EventChangeProposal<CalendarEvent>) =>
        proposal.proposed.start.getUTCDay() === 0 ? 'No events on Sundays' : true,
    })
    expect(calendar.moveEvent('meeting', { start: at('2026-03-08T15:00:00Z') })).toMatchObject({
      accepted: false,
      reason: 'No events on Sundays',
    })
    expect(calendar.moveEvent('meeting', { start: at('2026-04-02T15:00:00Z') })).toMatchObject({
      accepted: false,
      reason: 'out-of-bounds',
    })
    expect(onEventChange).not.toHaveBeenCalled()
  })
})

describe('creation, deletion and slots', () => {
  it('creates timed and all-day proposals', () => {
    const onEventCreate = vi.fn()
    const calendar = create({ onEventCreate, validateEventCreate: () => true })
    const timed = calendar.createEvent({
      start: at('2026-03-05T16:02:00Z'),
      end: at('2026-03-05T15:01:00Z'),
    })
    expect(
      timed.accepted && [
        iso(timed.proposal.start),
        iso(timed.proposal.end),
        timed.proposal.durationMinutes,
      ],
    ).toEqual(['2026-03-05T15:00:00.000Z', '2026-03-05T16:00:00.000Z', 60])
    const allDay = calendar.createEvent({
      start: at('2026-03-08T12:00:00Z'),
      end: at('2026-03-08T12:00:00Z'),
      allDay: true,
    })
    expect(allDay.accepted && allDay.proposal.durationMinutes).toBe(23 * 60)
    expect(onEventCreate).toHaveBeenCalledTimes(2)
  })

  it('requests deletion and reports slot selections', () => {
    const onEventDelete = vi.fn()
    const onSlotSelect = vi.fn()
    const calendar = create({ onEventDelete, onSlotSelect })
    calendar.deleteEvent('meeting')
    expect(onEventDelete).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: 'meeting', original: sample[0] }),
    )
    const selection = calendar.selectTimeRange({
      start: at('2026-03-05T15:00:00Z'),
      end: at('2026-03-05T15:59:00Z'),
    })
    expect(selection.accepted && selection.proposal.durationMinutes).toBe(60)
    expect(onSlotSelect).toHaveBeenCalledTimes(1)
  })

  it('snaps to the nearest occurrence inside a repeated hour', () => {
    const calendar = create({ initialState: { date: at('2026-11-01T12:00:00Z'), view: 'day' } })
    // 06:37Z is 01:37 EST (the second 01:37); it snaps to 01:30 EST, not 01:30 EDT.
    expect(iso(calendar.snapDate(at('2026-11-01T06:37:00Z')))).toBe('2026-11-01T06:30:00.000Z')
    expect(iso(calendar.snapDate(at('2026-11-01T05:37:00Z')))).toBe('2026-11-01T05:30:00.000Z')
  })
})

describe('selection and clicks', () => {
  it('selects events through a controllable state slice', () => {
    const onEventSelect = vi.fn()
    const calendar = create({ onEventSelect })
    calendar.selectEvent('meeting')
    expect(calendar.getState().selectedEventId).toBe('meeting')
    expect(onEventSelect).toHaveBeenCalledWith('meeting', {
      changed: ['selectedEventId'],
      reason: 'event-select',
    })
    calendar.selectEvent('unknown')
    expect(calendar.getState().selectedEventId).toBe('meeting')

    const controlled = create({ state: { selectedEventId: null }, onEventSelect })
    controlled.selectEvent('trip')
    expect(controlled.getState().selectedEventId).toBeNull()
  })

  it('reports event and date clicks with Date values', () => {
    const onEventClick = vi.fn()
    const onDateClick = vi.fn()
    const calendar = create({ onEventClick, onDateClick })
    calendar.clickEvent('meeting')
    calendar.clickDate(at('2026-03-08T20:00:00Z'))
    expect(onEventClick.mock.calls[0]?.[0]).toMatchObject({ id: 'meeting' })
    expect(onDateClick.mock.calls[0]?.[0]).toMatchObject({
      dayKey: 'gregory:2026-03-08',
      date: at('2026-03-08T05:00:00Z'),
    })
  })
})
