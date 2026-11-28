import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  createCalendar,
  eventsFeature,
  monthViewFeature,
  timelineFeature,
  timelineLayoutFeature,
  type CalendarSystemOption,
  type SecondaryCalendarOption,
  type TimelineOptions,
} from '../src/index'
import { engine, fixedClock } from './helpers'

interface Task {
  readonly id: string
  readonly start: Date
  readonly end: Date
  readonly allDay?: boolean
  readonly resource?: string
}

const tasks = eventsFeature<Task>()
const features = [monthViewFeature, timelineFeature, tasks, timelineLayoutFeature(tasks)] as const

function create(
  options: TimelineOptions & {
    readonly date?: string
    readonly timeZone?: string
    readonly calendarSystem?: CalendarSystemOption
    readonly secondaryCalendars?: readonly SecondaryCalendarOption[]
    readonly events?: readonly Task[]
  } = {},
) {
  return createCalendar({
    dateEngine: engine,
    features,
    timeZone: options.timeZone ?? 'UTC',
    calendarSystem: options.calendarSystem,
    secondaryCalendars: options.secondaryCalendars,
    clock: fixedClock('2024-03-15T12:00:00Z'),
    initialState: { date: new Date(options.date ?? '2024-03-15T12:00:00Z'), view: 'timeline' },
    timelineScale: options.timelineScale,
    timelineLength: options.timelineLength,
    timelineStep: options.timelineStep,
    events: options.events ?? [],
  })
}

const iso = (date: Date) => date.toISOString().slice(0, 10)

describe('timeline axis', () => {
  it('lays out days in civil-day units with month groups', () => {
    const timeline = create({ timelineLength: 30 }).getTimeline()
    expect(timeline.unit).toBe('day')
    expect(timeline.length).toBe(30)
    expect(timeline.ticks).toHaveLength(30)
    expect(timeline.ticks.map((tick) => tick.position)).toEqual([...Array(30).keys()])
    expect(iso(timeline.start)).toBe('2024-03-15')
    expect(timeline.ticks[0]?.day?.isToday).toBe(true)
    // March 15-31 (17 days) and April 1-13 (13 days).
    expect(timeline.groups.map((group) => [group.label, group.position, group.size])).toEqual([
      ['March 2024', 0, 17],
      ['April 2024', 17, 13],
    ])
  })

  it('starts weeks on the locale week start and months at their first day', () => {
    const weeks = create({ timelineScale: 'week', timelineLength: 4 }).getTimeline()
    expect(iso(weeks.start)).toBe('2024-03-10') // en-US weeks start on Sunday
    expect(weeks.ticks.map((tick) => tick.size)).toEqual([7, 7, 7, 7])
    expect(weeks.length).toBe(28)

    const months = create({ timelineScale: 'month', timelineLength: 3 }).getTimeline()
    expect(months.ticks.map((tick) => [tick.label, tick.position, tick.size])).toEqual([
      ['Mar', 0, 31],
      ['Apr', 31, 30],
      ['May', 61, 31],
    ])
    expect(months.ticks[0]?.isCurrent).toBe(true)
  })

  it('gives months of any calendar their real width (Hebrew leap year, Coptic 13th month)', () => {
    const hebrew = create({
      calendarSystem: 'hebrew',
      timelineScale: 'month',
      timelineLength: 13,
      date: '2023-09-20T12:00:00Z', // Tishrei 5784, a leap year
    }).getTimeline()
    expect(hebrew.ticks.map((tick) => tick.size).reduce((a, b) => a + b, 0)).toBe(383)
    expect(hebrew.groups.map((group) => group.fields.year)).toEqual([5784])

    const coptic = create({
      calendarSystem: 'coptic',
      timelineScale: 'month',
      timelineLength: 13,
      date: '2023-09-15T12:00:00Z',
    }).getTimeline()
    const sizes = coptic.ticks.map((tick) => tick.size)
    expect(sizes.filter((size) => size === 30)).toHaveLength(12)
    expect(sizes.some((size) => size === 5 || size === 6)).toBe(true)
  })

  it('counts real hours on DST days', () => {
    const fallBack = create({
      timeZone: 'America/New_York',
      timelineScale: 'hour',
      date: '2024-11-03T12:00:00Z',
    }).getTimeline()
    expect(fallBack.unit).toBe('hour')
    expect(fallBack.length).toBe(25)
    expect(fallBack.ticks).toHaveLength(25)
    expect(fallBack.ticks.filter((tick) => tick.label === '1 AM')).toHaveLength(2)

    const springForward = create({
      timeZone: 'America/New_York',
      timelineScale: 'hour',
      date: '2024-03-10T12:00:00Z',
    }).getTimeline()
    expect(springForward.length).toBe(23)
    expect(springForward.ticks.some((tick) => tick.label === '2 AM')).toBe(false)
  })

  it('maps dates to positions and back, keeping DST days one day wide', () => {
    const calendar = create({ timeZone: 'America/New_York', date: '2024-11-01T12:00:00Z' })
    const nov3 = new Date('2024-11-03T04:00:00Z') // midnight EDT, the 25-hour day
    expect(calendar.getTimelinePosition(nov3)).toBe(2)
    const nov4 = new Date('2024-11-04T05:00:00Z') // midnight EST
    expect(calendar.getTimelinePosition(nov4)).toBe(3)
    expect(calendar.getTimelinePosition(new Date('2024-11-03T16:30:00Z'))).toBeCloseTo(2.5, 10)

    fc.assert(
      fc.property(fc.integer({ min: 0, max: 30 * 86_400_000 - 1 }), (offset) => {
        const date = new Date(calendar.getTimeline().start.getTime() + offset)
        expect(calendar.getTimelineInstant(calendar.getTimelinePosition(date))).toEqual(date)
      }),
      { numRuns: 200 },
    )
  })

  it('navigates by timelineStep', () => {
    const calendar = create({ timelineLength: 14, timelineStep: 7 })
    calendar.next()
    expect(iso(calendar.getTimeline().start)).toBe('2024-03-22')
    calendar.setOptions((options) => ({ ...options, timelineScale: 'month', timelineStep: 2 }))
    calendar.next()
    expect(calendar.getTimeline().ticks[0]?.label).toBe('May')
  })
})

describe('timeline with secondary calendars and day adjustments', () => {
  it('shows the months of a secondary calendar as their own band', () => {
    const timeline = create({
      timelineLength: 60,
      date: '2024-03-01T12:00:00Z',
      secondaryCalendars: ['hebrew'],
    }).getTimeline()
    const hebrew = timeline.secondaryGroups[0] ?? []
    expect(hebrew.map((group) => group.fields.monthCode)).toEqual(['M05L', 'M06', 'M07'])
    // 1 Adar II 5784 is March 11, 2024: position 10 from March 1.
    expect(hebrew[1]?.position).toBe(10)
    expect(timeline.days[0]?.secondary[0]?.calendarSystem).toBe('hebrew')
  })

  it('moves month bands by the adjustment and keeps days, positions and bars', () => {
    const event: Task = {
      id: 'trip',
      start: new Date('2024-03-20T00:00:00Z'),
      end: new Date('2024-03-23T00:00:00Z'),
      allDay: true,
    }
    const options = { timelineLength: 60, date: '2024-03-01T12:00:00Z', events: [event] }
    const plain = create({
      ...options,
      calendarSystem: 'islamic-umalqura',
      secondaryCalendars: ['hebrew'],
    })
    const adjusted = create({
      ...options,
      calendarSystem: { calendarSystem: 'islamic-umalqura', dayAdjustment: -1 },
      secondaryCalendars: [{ calendarSystem: 'hebrew', dayAdjustment: 1 }],
    })
    const [plainGroups, adjustedGroups] = [plain, adjusted].map((c) => c.getTimeline().groups)
    expect(adjustedGroups?.[1]?.position).toBe((plainGroups?.[1]?.position ?? 0) + 1)
    const [plainHebrew, adjustedHebrew] = [plain, adjusted].map(
      (c) => c.getTimeline().secondaryGroups[0],
    )
    expect(adjustedHebrew?.[1]?.position).toBe((plainHebrew?.[1]?.position ?? 0) - 1)

    expect(adjusted.getTimeline().days.map((day) => day.date)).toEqual(
      plain.getTimeline().days.map((day) => day.date),
    )
    const bar = (c: typeof plain) => c.getTimelineLayout().placements[0]
    expect([bar(adjusted)?.startPosition, bar(adjusted)?.endPosition]).toEqual([
      bar(plain)?.startPosition,
      bar(plain)?.endPosition,
    ])
  })

  it('follows a changed adjustment on a live calendar', () => {
    const calendar = create({ calendarSystem: 'islamic-umalqura', date: '2024-03-01T12:00:00Z' })
    const before = calendar.getTimeline().groups[1]?.position ?? 0
    calendar.setOptions((options) => ({
      ...options,
      calendarSystem: { calendarSystem: 'islamic-umalqura', dayAdjustment: -1 },
    }))
    expect(calendar.getTimeline().groups[1]?.position).toBe(before + 1)
  })
})

describe('timeline layout', () => {
  const day = (n: number) => new Date(Date.UTC(2024, 2, n))
  const events: Task[] = [
    { id: 'a', start: day(16), end: day(20), resource: 'alice' },
    { id: 'b', start: day(18), end: day(22), resource: 'alice' },
    { id: 'c', start: day(20), end: day(21), resource: 'alice' }, // touches a: shares its lane
    { id: 'd', start: day(10), end: day(17), resource: 'bob' }, // starts before the timeline
    { id: 'e', start: day(30), end: day(60), resource: 'bob' }, // ends after it
  ]

  it('places bars in lanes per row and flags clipping', () => {
    const calendar = create({ timelineLength: 30, events })
    const alice = calendar.getTimelineLayout({
      filter: (event) => event.original.resource === 'alice',
    })
    expect(alice.laneCount).toBe(2)
    const lanes = Object.fromEntries(alice.placements.map((p) => [p.event.id, p.lane]))
    expect(lanes).toEqual({ a: 0, b: 1, c: 0 })
    expect(alice.placements.find((p) => p.event.id === 'a')).toMatchObject({
      startPosition: 1,
      endPosition: 5,
    })

    const bob = calendar.getTimelineLayout({ filter: (event) => event.original.resource === 'bob' })
    const d = bob.placements.find((p) => p.event.id === 'd')
    const e = bob.placements.find((p) => p.event.id === 'e')
    expect(d).toMatchObject({ startPosition: 0, continuesBefore: true, continuesAfter: false })
    expect(e).toMatchObject({ endPosition: 30, continuesAfter: true })
  })

  it('is deterministic for any input order and never overlaps bars in a lane', () => {
    fc.assert(
      fc.property(fc.shuffledSubarray(events, { minLength: events.length }), (shuffled) => {
        const layout = create({ timelineLength: 30, events: shuffled }).getTimelineLayout()
        const reference = create({ timelineLength: 30, events }).getTimelineLayout()
        expect(layout.placements.map((p) => [p.event.id, p.lane])).toEqual(
          reference.placements.map((p) => [p.event.id, p.lane]),
        )
        for (const a of layout.placements) {
          for (const b of layout.placements) {
            if (a === b || a.lane !== b.lane) continue
            expect(a.endPosition <= b.startPosition || b.endPosition <= a.startPosition).toBe(true)
          }
        }
      }),
      { numRuns: 30 },
    )
  })
})

describe('timeline options', () => {
  it('rejects invalid values', () => {
    // @ts-expect-error an unknown scale
    expect(() => create({ timelineScale: 'year' })).toThrow('timelineScale')
    expect(() => create({ timelineLength: 0 })).toThrow('timelineLength')
    expect(() => create({ timelineStep: 1.5 })).toThrow('timelineStep')
  })
})
