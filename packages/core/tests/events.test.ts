import { describe, expect, it } from 'vitest'
import {
  createCalendar,
  dayViewFeature,
  eventsFeature,
  monthViewFeature,
  weekViewFeature,
  type CalendarEvent,
} from '../src/index'
import { engine, fixedClock, iso } from './helpers'

const conventional = eventsFeature()
const features = [monthViewFeature, weekViewFeature, dayViewFeature, conventional] as const
const at = (value: string) => new Date(value)
const day = (value: string) => new Date(`${value}T00:00:00Z`)

function create(events: readonly CalendarEvent[], extra: Record<string, unknown> = {}) {
  return createCalendar({
    dateEngine: engine,
    features,
    clock: fixedClock('2024-03-15T12:00:00Z'),
    initialState: { date: day('2024-03-15'), view: 'month' },
    events,
    ...extra,
  })
}

describe('normalization', () => {
  it('validates events and reports issues instead of repairing them', () => {
    const events = Object.freeze([
      Object.freeze({
        id: 'a',
        start: at('2024-03-10T10:00:00Z'),
        end: at('2024-03-10T11:00:00Z'),
      }),
      Object.freeze({ id: '', start: at('2024-03-10T10:00:00Z') }),
      Object.freeze({ id: 'a', start: at('2024-03-11T10:00:00Z') }),
      Object.freeze({ id: 'bad-start', start: new Date(Number.NaN) }),
      Object.freeze({
        id: 'bad-end',
        start: at('2024-03-10T10:00:00Z'),
        end: new Date(Number.NaN),
      }),
      Object.freeze({
        id: 'negative',
        start: at('2024-03-10T10:00:00Z'),
        end: at('2024-03-10T09:00:00Z'),
      }),
      Object.freeze({ id: 'instant', start: at('2024-03-10T12:00:00Z') }),
    ])
    const calendar = create(events)
    expect(calendar.getEvents().map((event) => event.id)).toEqual(['a', 'instant'])
    expect(calendar.getEventIssues().map((issue) => `${issue.kind}:${issue.index}`)).toEqual([
      'missing-id:1',
      'duplicate-id:2',
      'invalid-start:3',
      'invalid-end:4',
      'negative-duration:5',
    ])
    const instant = calendar.getEvent('instant')
    expect(instant?.durationMinutes).toBe(0)
    expect(instant?.original).toBe(events[6])
  })

  it('sorts deterministically regardless of input order', () => {
    const events: CalendarEvent[] = [
      { id: 'c', start: at('2024-03-10T10:00:00Z'), end: at('2024-03-10T11:00:00Z') },
      { id: 'b', start: at('2024-03-10T10:00:00Z'), end: at('2024-03-10T12:00:00Z') },
      { id: 'a', start: at('2024-03-10T10:00:00Z'), end: at('2024-03-10T11:00:00Z') },
      { id: 'z', start: at('2024-03-10T09:00:00Z') },
    ]
    const forward = create(events)
      .getEvents()
      .map((event) => event.id)
    const backward = create([...events].reverse())
      .getEvents()
      .map((event) => event.id)
    expect(forward).toEqual(['z', 'b', 'a', 'c'])
    expect(backward).toEqual(forward)
  })

  it('uses civil days for all-day events, never fixed 24-hour blocks', () => {
    const calendar = create(
      [
        {
          id: 'dst',
          start: at('2026-03-07T05:00:00Z'),
          end: at('2026-03-10T04:00:00Z'),
          allDay: true,
        },
        {
          id: 'partial-end',
          start: at('2026-03-07T15:00:00Z'),
          end: at('2026-03-08T10:00:00Z'),
          allDay: true,
        },
        { id: 'one-day', start: at('2026-03-08T12:00:00Z'), allDay: true },
      ],
      { timeZone: 'America/New_York' },
    )
    const dst = calendar.getEvent('dst')
    expect(iso(dst?.start ?? new Date(0))).toBe('2026-03-07T05:00:00.000Z')
    expect(iso(dst?.end ?? new Date(0))).toBe('2026-03-10T04:00:00.000Z')
    expect(dst?.durationMinutes).toBe(71 * 60)
    expect(iso(calendar.getEvent('partial-end')?.end ?? new Date(0))).toBe(
      '2026-03-09T04:00:00.000Z',
    )
    expect(calendar.getEvent('one-day')?.durationMinutes).toBe(23 * 60)
  })

  it('keeps timed instants and re-derives all-day days when the time zone changes', () => {
    const calendar = create([
      { id: 'timed', start: at('2024-03-10T10:00:00Z'), end: at('2024-03-10T11:00:00Z') },
      { id: 'all-day', start: at('2024-03-10T00:00:00Z'), allDay: true },
    ])
    calendar.setOptions((previous) => ({ ...previous, timeZone: 'America/New_York' }))
    expect(iso(calendar.getEvent('timed')?.start ?? new Date(0))).toBe('2024-03-10T10:00:00.000Z')
    // Midnight UTC is March 9 in New York (design decision: all-day events): the all-day event moves to that civil day.
    expect(iso(calendar.getEvent('all-day')?.start ?? new Date(0))).toBe('2024-03-09T05:00:00.000Z')
  })

  it('does not re-normalize after unrelated changes', () => {
    const calendar = create([{ id: 'a', start: at('2024-03-10T10:00:00Z') }], {
      selectionMode: 'single',
    })
    const first = calendar.getEvents()
    calendar.next()
    calendar.select(day('2024-04-02'))
    calendar.setOptions((previous) => ({ ...previous, calendarSystem: 'persian', locale: 'fa-IR' }))
    expect(calendar.getEvents()).toBe(first)
  })

  it('supports custom event shapes through accessors', () => {
    interface Appointment {
      readonly key: number
      readonly startsAt: Date
      readonly minutes: number
      readonly wholeDay: boolean
    }
    const appointments = eventsFeature<Appointment>()
    const source: Appointment = {
      key: 7,
      startsAt: at('2024-03-12T09:00:00Z'),
      minutes: 90,
      wholeDay: false,
    }
    const calendar = createCalendar({
      dateEngine: engine,
      features: [monthViewFeature, appointments],
      events: [source],
      getEventId: (appointment) => `appointment-${appointment.key}`,
      getEventStart: (appointment) => appointment.startsAt,
      getEventEnd: (appointment) =>
        new Date(appointment.startsAt.getTime() + appointment.minutes * 60_000),
      getEventAllDay: (appointment) => appointment.wholeDay,
    })
    const [event] = calendar.getEvents()
    expect(event?.id).toBe('appointment-7')
    expect(event?.original).toBe(source)
    expect(event?.durationMinutes).toBe(90)
  })
})

describe('queries', () => {
  const events: CalendarEvent[] = [
    { id: 'before', start: at('2024-02-25T10:00:00Z'), end: at('2024-03-02T10:00:00Z') },
    { id: 'inside', start: at('2024-03-10T10:00:00Z'), end: at('2024-03-10T11:00:00Z') },
    { id: 'adjacent', start: at('2024-03-09T23:00:00Z'), end: at('2024-03-10T00:00:00Z') },
    { id: 'instant-at-start', start: at('2024-03-10T00:00:00Z') },
    { id: 'instant-at-end', start: at('2024-03-11T00:00:00Z') },
    { id: 'after', start: at('2024-05-01T10:00:00Z') },
  ]

  it('uses half-open interval intersection', () => {
    const calendar = create(events)
    const ids = (list: readonly { id: string }[]) => list.map((event) => event.id).sort()
    expect(ids(calendar.getEventsForDate(at('2024-03-10T15:00:00Z')))).toEqual([
      'inside',
      'instant-at-start',
    ])
    expect(
      ids(calendar.getEventsInRange({ start: day('2024-03-01'), end: day('2024-03-03') })),
    ).toEqual(['before'])
    expect(ids(calendar.getVisibleEvents())).toEqual(
      ['adjacent', 'before', 'inside', 'instant-at-end', 'instant-at-start'].sort(),
    )
  })
})

describe('segmentation', () => {
  it('splits multi-day events at civil days with continuation flags', () => {
    const calendar = create(
      [{ id: 'trip', start: at('2026-03-07T20:00:00Z'), end: at('2026-03-09T10:00:00Z') }],
      { timeZone: 'America/New_York' },
    )
    const days = calendar.getDailyEventSegments({
      start: at('2026-03-07T05:00:00Z'),
      end: at('2026-03-10T04:00:00Z'),
    })
    expect(days.map((entry) => entry.dayKey)).toEqual([
      'gregory:2026-03-07',
      'gregory:2026-03-08',
      'gregory:2026-03-09',
    ])
    const segments = days.flatMap((entry) => entry.segments)
    expect(
      segments.map((segment) => [
        iso(segment.start),
        iso(segment.end),
        segment.continuesBefore,
        segment.continuesAfter,
      ]),
    ).toEqual([
      ['2026-03-07T20:00:00.000Z', '2026-03-08T05:00:00.000Z', false, true],
      ['2026-03-08T05:00:00.000Z', '2026-03-09T04:00:00.000Z', true, true],
      ['2026-03-09T04:00:00.000Z', '2026-03-09T10:00:00.000Z', true, false],
    ])
    expect(new Set(segments.map((segment) => segment.id)).size).toBe(3)
  })

  it('clips events crossing the visible range and year boundaries', () => {
    const calendar = create([
      {
        id: 'new-year',
        start: at('2024-12-30T00:00:00Z'),
        end: at('2025-01-03T00:00:00Z'),
        allDay: true,
      },
    ])
    const [segment] = calendar.getEventSegments({
      start: day('2025-01-01'),
      end: day('2025-02-01'),
    })
    expect(segment).toMatchObject({ continuesBefore: true, continuesAfter: false })
    expect(iso(segment?.start ?? new Date(0))).toBe('2025-01-01T00:00:00.000Z')
  })

  it('segments across a Hebrew leap month boundary and keeps instants on calendar change', () => {
    const calendar = create(
      [
        {
          id: 'purim-week',
          start: at('2024-03-08T00:00:00Z'),
          end: at('2024-03-14T00:00:00Z'),
          allDay: true,
        },
      ],
      {
        calendarSystem: 'hebrew',
        initialState: { date: day('2024-03-10'), view: 'month' },
      },
    )
    const months = calendar.getMonthModels()
    const range = { start: months[0]?.start ?? new Date(0), end: months[0]?.end ?? new Date(0) }
    const days = calendar.getDailyEventSegments(range).filter((entry) => entry.segments.length > 0)
    expect(days[0]?.dayKey).toBe('hebrew:2024-03-08')
    expect(days.at(-1)?.dayKey).toBe('hebrew:2024-03-10')
    expect(calendar.getEvent('purim-week')?.start.getTime()).toBe(day('2024-03-08').getTime())
  })
})
