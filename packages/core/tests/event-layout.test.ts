import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  createCalendar,
  dayViewFeature,
  eventLayoutFeature,
  eventsFeature,
  monthViewFeature,
  timeGridFeature,
  weekViewFeature,
  type CalendarEvent,
  type TimedLayoutAlgorithm,
} from '../src/index'
import { engine } from './helpers'

const events = eventsFeature()
const layout = eventLayoutFeature(events)
const features = [
  dayViewFeature,
  weekViewFeature,
  monthViewFeature,
  timeGridFeature,
  events,
  layout,
] as const
const at = (time: string) => new Date(`2026-06-03T${time}:00Z`)

function scheduler(list: readonly CalendarEvent[], extra: Record<string, unknown> = {}) {
  return createCalendar({
    dateEngine: engine,
    features,
    events: list,
    weekStartsOn: 1,
    initialState: { date: at('12:00'), view: 'day' },
    ...extra,
  })
}

function timedLayout(calendar: ReturnType<typeof scheduler>) {
  const [column] = calendar.getTimeGrid().columns
  if (column === undefined) throw new Error('no column')
  return { column, layout: calendar.getTimedEventLayout(column) }
}

const byId = <T extends { segment: { event: { id: string } } }>(items: readonly T[]) =>
  new Map(items.map((item) => [item.segment.event.id, item]))

describe('timed layout', () => {
  it('places overlapping events in columns and reuses columns for adjacent ones', () => {
    const calendar = scheduler([
      { id: 'a', start: at('09:00'), end: at('11:00') },
      { id: 'b', start: at('10:00'), end: at('12:00') },
      { id: 'c', start: at('11:00'), end: at('12:00') },
      { id: 'd', start: at('14:00'), end: at('15:00') },
    ])
    const items = byId(timedLayout(calendar).layout)
    expect(items.get('a')).toMatchObject({
      column: 0,
      columnCount: 2,
      columnSpan: 1,
      startOffsetMinutes: 540,
      durationMinutes: 120,
    })
    expect(items.get('b')).toMatchObject({ column: 1, columnCount: 2 })
    expect(items.get('c')).toMatchObject({ column: 0, columnCount: 2 })
    expect(items.get('d')).toMatchObject({ column: 0, columnCount: 1, columnSpan: 1 })
  })

  it('expands spans into free columns', () => {
    const calendar = scheduler([
      { id: 'a', start: at('09:00'), end: at('12:00') },
      { id: 'b', start: at('09:00'), end: at('10:00') },
      { id: 'c', start: at('09:00'), end: at('10:00') },
      { id: 'd', start: at('10:00'), end: at('12:00') },
    ])
    expect(byId(timedLayout(calendar).layout).get('d')).toMatchObject({
      column: 1,
      columnCount: 3,
      columnSpan: 2,
    })
  })

  it('uses the same elapsed axis as slots across DST', () => {
    const calendar = scheduler(
      [
        {
          id: 'second-0130',
          start: new Date('2026-11-01T06:30:00Z'),
          end: new Date('2026-11-01T07:30:00Z'),
        },
        {
          id: 'at-slot',
          start: new Date('2026-11-01T08:00:00Z'),
          end: new Date('2026-11-01T09:00:00Z'),
        },
      ],
      {
        timeZone: 'America/New_York',
        slotDurationMinutes: 60,
        initialState: { date: new Date('2026-11-01T12:00:00Z'), view: 'day' },
      },
    )
    const { column, layout: items } = timedLayout(calendar)
    const placed = byId(items)
    const repeated = placed.get('second-0130')
    // 01:30 EST is 150 elapsed minutes after midnight EDT; it lies halfway into the second 01:00 slot.
    expect(repeated).toMatchObject({ startOffsetMinutes: 150, slotFraction: 0.5 })
    expect(column.slots[repeated?.slotIndex ?? -1]).toMatchObject({
      isRepeated: true,
      offsetMinutes: 120,
    })
    const aligned = placed.get('at-slot')
    expect(aligned?.slotFraction).toBe(0)
    expect(column.slots[aligned?.slotIndex ?? -1]?.offsetMinutes).toBe(aligned?.startOffsetMinutes)
  })

  it('clips overnight events to the column with continuation flags', () => {
    const calendar = scheduler([
      { id: 'night', start: at('22:00'), end: new Date('2026-06-04T02:00:00Z') },
    ])
    const [item] = timedLayout(calendar).layout
    expect(item).toMatchObject({ startOffsetMinutes: 1320, durationMinutes: 120 })
    expect(item?.segment).toMatchObject({ continuesBefore: false, continuesAfter: true })
  })

  it('accepts a replacement algorithm', () => {
    const singleColumn: TimedLayoutAlgorithm = (items) =>
      new Map(items.map((item) => [item.id, { column: 0, columnCount: 1, columnSpan: 1 }]))
    const custom = eventLayoutFeature(events, { timed: singleColumn })
    const calendar = createCalendar({
      dateEngine: engine,
      features: [dayViewFeature, timeGridFeature, events, custom],
      events: [
        { id: 'a', start: at('09:00'), end: at('11:00') },
        { id: 'b', start: at('10:00'), end: at('12:00') },
      ],
      initialState: { date: at('12:00'), view: 'day' },
    })
    const [column] = calendar.getTimeGrid().columns
    expect(column && calendar.getTimedEventLayout(column).map((item) => item.column)).toEqual([
      0, 0,
    ])
  })
})

/** Puts event "b" before every other event. */
function bFirst(x: { id: string }, y: { id: string }): number {
  if (x.id === 'b') return -1
  if (y.id === 'b') return 1
  return 0
}

describe('row layout', () => {
  const allDay = (id: string, start: string, end: string): CalendarEvent => ({
    id,
    start: new Date(`${start}T00:00:00Z`),
    end: new Date(`${end}T00:00:00Z`),
    allDay: true,
  })

  it('assigns lanes and reports overflow per day', () => {
    const calendar = scheduler(
      [
        allDay('long', '2026-06-01', '2026-06-05'),
        allDay('mid', '2026-06-02', '2026-06-04'),
        allDay('short', '2026-06-03', '2026-06-04'),
        { id: 'timed', start: at('09:00'), end: at('10:00') },
      ],
      { maxEventLanes: 2, initialState: { date: at('12:00'), view: 'week' } },
    )
    const week = calendar.getWeekModel()
    const result = calendar.getRowEventLayout({ days: week.days })
    const placed = byId(result.placements)
    expect(placed.get('long')).toMatchObject({
      startColumn: 0,
      columnSpan: 4,
      lane: 0,
      isHidden: false,
    })
    expect(placed.get('mid')).toMatchObject({ startColumn: 1, columnSpan: 2, lane: 1 })
    expect(placed.get('short')).toMatchObject({
      startColumn: 2,
      columnSpan: 1,
      lane: 2,
      isHidden: true,
    })
    expect(placed.get('timed')).toMatchObject({
      startColumn: 2,
      columnSpan: 1,
      lane: 3,
      isHidden: true,
    })
    expect(result.laneCount).toBe(2)
    expect(result.hiddenCountByDay).toEqual([0, 0, 2, 0, 0, 0, 0])
    expect(result.hiddenByDay[2]?.map((segment) => segment.event.id)).toEqual(['short', 'timed'])
    expect(result.hiddenByDay[0]).toEqual([])
    expect(
      calendar.getRowEventLayout({ days: week.days, include: 'all-day' }).placements,
    ).toHaveLength(3)
  })

  it('splits events at hidden weekdays in a workweek', () => {
    const calendar = scheduler([allDay('weekend-trip', '2026-06-05', '2026-06-09')], {
      visibleWeekdays: [1, 2, 3, 4, 5],
      initialState: { date: new Date('2026-06-08T12:00:00Z'), view: 'week' },
    })
    const lastWeek = calendar.getRowEventLayout({
      days: createCalendar({
        dateEngine: engine,
        features,
        weekStartsOn: 1,
        visibleWeekdays: [1, 2, 3, 4, 5],
        initialState: { date: at('12:00'), view: 'week' },
      }).getWeekModel().days,
    })
    expect(
      lastWeek.placements.map((item) => [
        item.startColumn,
        item.columnSpan,
        item.segment.continuesAfter,
      ]),
    ).toEqual([[4, 1, true]])
    const thisWeek = calendar.getRowEventLayout({ days: calendar.getWeekModel().days })
    expect(
      thisWeek.placements.map((item) => [
        item.startColumn,
        item.columnSpan,
        item.segment.continuesBefore,
      ]),
    ).toEqual([[0, 1, true]])
  })

  it('lays out month rows including events that cross the row boundary', () => {
    const calendar = scheduler([allDay('cross', '2026-06-06', '2026-06-10')], {
      initialState: { date: at('12:00'), view: 'month' },
    })
    const rows = calendar
      .getMonthModel()
      .weeks.map((week) => calendar.getRowEventLayout({ days: week.days }))
    const pieces = rows
      .flatMap((row) => row.placements)
      .map((item) => [
        item.startColumn,
        item.columnSpan,
        item.segment.continuesBefore,
        item.segment.continuesAfter,
      ])
    expect(pieces).toEqual([
      [5, 2, false, true],
      [0, 2, true, false],
    ])
  })

  it('takes a per-row lane limit over maxEventLanes', () => {
    const calendar = scheduler(
      [
        allDay('long', '2026-06-01', '2026-06-05'),
        allDay('mid', '2026-06-02', '2026-06-04'),
        allDay('short', '2026-06-03', '2026-06-04'),
      ],
      { maxEventLanes: 2, initialState: { date: at('12:00'), view: 'week' } },
    )
    const days = calendar.getWeekModel().days
    const one = calendar.getRowEventLayout({ days, maxLanes: 1 })
    expect(one.laneCount).toBe(1)
    expect(one.hiddenCountByDay).toEqual([0, 1, 2, 0, 0, 0, 0])
    const three = calendar.getRowEventLayout({ days, maxLanes: 3 })
    expect(three.laneCount).toBe(3)
    expect(three.hiddenCountByDay).toEqual([0, 0, 0, 0, 0, 0, 0])
    // Without maxLanes the option applies, and each limit keeps its own memo entry.
    expect(calendar.getRowEventLayout({ days }).laneCount).toBe(2)
    expect(calendar.getRowEventLayout({ days, maxLanes: 1 })).toBe(one)
    expect(calendar.getRowEventLayout({ days, maxLanes: undefined }).laneCount).toBe(2)
  })

  it('rejects an invalid per-row lane limit', () => {
    const calendar = scheduler([], { initialState: { date: at('12:00'), view: 'week' } })
    const days = calendar.getWeekModel().days
    expect(() => calendar.getRowEventLayout({ days, maxLanes: 0 })).toThrow('maxLanes')
    expect(() => calendar.getRowEventLayout({ days, maxLanes: 1.5 })).toThrow('maxLanes')
  })

  it('honours a custom event order before the id tie-break', () => {
    const calendar = scheduler(
      [allDay('a', '2026-06-01', '2026-06-02'), allDay('b', '2026-06-01', '2026-06-02')],
      {
        eventOrder: bFirst,
        initialState: { date: at('12:00'), view: 'week' },
      },
    )
    const placed = byId(
      calendar.getRowEventLayout({ days: calendar.getWeekModel().days }).placements,
    )
    expect(placed.get('b')?.lane).toBe(0)
    expect(placed.get('a')?.lane).toBe(1)
  })
})

describe('layout properties', () => {
  const hour = 3_600_000
  const base = Date.UTC(2026, 5, 3)
  const eventList = fc
    .array(
      fc.record({
        start: fc.integer({ min: 0, max: 23 * 4 }),
        length: fc.integer({ min: 0, max: 16 }),
      }),
      { maxLength: 30 },
    )
    .map((list): CalendarEvent[] =>
      list.map((event, index) => ({
        id: `e${index}`,
        start: new Date(base + (event.start * hour) / 4),
        end: new Date(base + ((event.start + event.length) * hour) / 4),
      })),
    )

  it('never places overlapping events in the same column and ignores input order', () => {
    fc.assert(
      fc.property(eventList, fc.integer(), (list, seed) => {
        const shuffled = [...list].sort(
          (a, b) =>
            ((Number(a.id.slice(1)) * 7919 + seed) % 97) -
            ((Number(b.id.slice(1)) * 7919 + seed) % 97),
        )
        const first = timedLayout(scheduler(list)).layout
        const second = byId(timedLayout(scheduler(shuffled)).layout)
        for (const item of first) {
          const other = second.get(item.segment.event.id)
          expect([other?.column, other?.columnCount, other?.columnSpan]).toEqual([
            item.column,
            item.columnCount,
            item.columnSpan,
          ])
        }
        for (const a of first) {
          for (const b of first) {
            if (a === b) continue
            const aEnd = Math.max(a.segment.end.getTime(), a.segment.start.getTime() + 1)
            const bEnd = Math.max(b.segment.end.getTime(), b.segment.start.getTime() + 1)
            const overlap = a.segment.start.getTime() < bEnd && b.segment.start.getTime() < aEnd
            const spanA = [a.column, a.column + a.columnSpan - 1]
            const sharesColumn = b.column >= (spanA[0] ?? 0) && b.column <= (spanA[1] ?? 0)
            if (overlap) expect(sharesColumn).toBe(false)
          }
        }
      }),
      { seed: 20261128, numRuns: 120 },
    )
  })

  const dayEvents = fc
    .array(
      fc.record({ start: fc.integer({ min: 0, max: 8 }), length: fc.integer({ min: 1, max: 5 }) }),
      { maxLength: 25 },
    )
    .map((list): CalendarEvent[] =>
      list.map((event, index) => ({
        id: `d${index}`,
        start: new Date(Date.UTC(2026, 5, 1 + event.start)),
        end: new Date(Date.UTC(2026, 5, 1 + event.start + event.length)),
        allDay: true,
      })),
    )

  it('a lane limit only hides lanes: same lanes for any input order, consistent overflow', () => {
    fc.assert(
      fc.property(dayEvents, fc.integer({ min: 1, max: 6 }), fc.integer(), (list, limit, seed) => {
        const shuffled = [...list].sort(
          (a, b) =>
            ((Number(a.id.slice(1)) * 7919 + seed) % 97) -
            ((Number(b.id.slice(1)) * 7919 + seed) % 97),
        )
        const week = { date: at('12:00'), view: 'week' }
        const free = scheduler(list, { initialState: week })
        const days = free.getWeekModel().days
        const unlimited = byId(free.getRowEventLayout({ days }).placements)
        const limited = scheduler(shuffled, { initialState: week }).getRowEventLayout({
          days,
          maxLanes: limit,
        })
        const expectedHidden: string[][] = days.map(() => [])
        for (const placement of limited.placements) {
          const reference = unlimited.get(placement.segment.event.id)
          expect(placement.lane).toBe(reference?.lane)
          expect(placement.isHidden).toBe(placement.lane >= limit)
          if (!placement.isHidden) continue
          for (let c = placement.startColumn; c < placement.startColumn + placement.columnSpan; c++)
            expectedHidden[c]?.push(placement.segment.id)
        }
        expect(limited.placements).toHaveLength(unlimited.size)
        expect(limited.laneCount).toBeLessThanOrEqual(limit)
        expect(limited.hiddenByDay.map((day) => day.map((segment) => segment.id))).toEqual(
          expectedHidden,
        )
        expect(limited.hiddenCountByDay).toEqual(expectedHidden.map((day) => day.length))
      }),
      { seed: 20261129, numRuns: 120 },
    )
  })
})
