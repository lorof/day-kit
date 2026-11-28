import fc from 'fast-check'
import { describe, expect, it, vi } from 'vitest'
import { createCalendar, monthViewFeature, type CalendarSystem } from '../src/index'
import { createKeyedMemo } from '../src/utils/memo'
import { engine, fixedClock } from './helpers'

const features = [monthViewFeature] as const
const origin = new Date('2024-03-15T12:00:00Z')

function create(calendarSystem: CalendarSystem = 'gregory') {
  return createCalendar({
    dateEngine: engine,
    features,
    calendarSystem,
    timeZone: 'UTC',
    clock: fixedClock('2024-03-15T12:00:00Z'),
    initialState: { date: origin },
    selectionMode: 'range',
  })
}

describe('getMonthModelAt (random access for virtualized month lists)', () => {
  it('returns the month at an offset from the month containing the origin', () => {
    const calendar = create()
    expect(calendar.getMonthModelAt(origin, 0).label).toBe('March 2024')
    expect(calendar.getMonthModelAt(origin, 1).label).toBe('April 2024')
    expect(calendar.getMonthModelAt(origin, -3).label).toBe('December 2023')
    expect(calendar.getMonthModelAt(origin, 22).label).toBe('January 2026')
    // The origin's day of month does not matter: Jan 31 + 1 month is February, not March.
    expect(calendar.getMonthModelAt(new Date('2024-01-31T12:00:00Z'), 1).label).toBe(
      'February 2024',
    )
  })

  it('uses calendar arithmetic (Hebrew leap months)', () => {
    const calendar = create('hebrew')
    const shevat = new Date('2024-01-11T12:00:00Z') // 1 Shevat 5784
    const codes = [0, 1, 2, 3].map((offset) => calendar.getMonthModelAt(shevat, offset).monthCode)
    expect(codes).toEqual(['M05', 'M05L', 'M06', 'M07'])
  })

  it('does not change the state or notify subscribers', () => {
    const calendar = create()
    const listener = vi.fn()
    calendar.subscribe(listener)
    calendar.getMonthModelAt(origin, 40)
    expect(listener).not.toHaveBeenCalled()
    expect(calendar.getMonthModel().label).toBe('March 2024')
  })

  it('decorates any month with the current selection and today', () => {
    const calendar = create()
    calendar.select(new Date('2024-05-30T00:00:00Z'))
    calendar.select(new Date('2024-06-02T00:00:00Z'))
    const june = calendar.getMonthModelAt(origin, 3)
    const inRange = june.weeks
      .flatMap((week) => week.days)
      .filter((day) => day.isInRange && !day.isOutsideMonth)
      .map((day) => day.label)
    expect(inRange).toEqual(['1', '2'])
    const march = calendar.getMonthModelAt(origin, 0)
    expect(march.weeks.flatMap((week) => week.days).some((day) => day.isToday)).toBe(true)
  })

  it('is memoized and shares models with the month view', () => {
    const calendar = create()
    expect(calendar.getMonthModelAt(origin, 2)).toBe(calendar.getMonthModelAt(origin, 2))
    expect(calendar.getMonthModelAt(origin, 0)).toBe(calendar.getMonthModel())
  })

  it('rejects non-integer offsets', () => {
    const calendar = create()
    expect(() => calendar.getMonthModelAt(origin, 1.5)).toThrow(RangeError)
  })
})

describe('getMonthOffset', () => {
  it('is the inverse of getMonthModelAt in every calendar system', () => {
    const systems: CalendarSystem[] = ['gregory', 'hebrew', 'chinese', 'coptic', 'japanese']
    for (const system of systems) {
      const calendar = create(system)
      fc.assert(
        fc.property(fc.integer({ min: -60, max: 60 }), (offset) => {
          const month = calendar.getMonthModelAt(origin, offset)
          expect(calendar.getMonthOffset(origin, month.start)).toBe(offset)
        }),
        { numRuns: 40 },
      )
    }
  })

  it('counts months between two dates, ignoring the day of month', () => {
    const calendar = create()
    expect(
      calendar.getMonthOffset(new Date('2024-03-31T00:00:00Z'), new Date('2025-03-01T00:00:00Z')),
    ).toBe(12)
    expect(
      calendar.getMonthOffset(new Date('2024-03-01T00:00:00Z'), new Date('2024-02-29T00:00:00Z')),
    ).toBe(-1)
  })
})

describe('keyed memo bound', () => {
  it('evicts the least recently used entries beyond the limit', () => {
    const memo = createKeyedMemo(3)
    const compute = vi.fn((value: string) => ({ value }))
    const get = (key: string) => memo.get(key, [], () => compute(key))
    const a = get('a')
    get('b')
    get('c')
    expect(get('a')).toBe(a) // a is now the most recently used
    get('d') // evicts b
    expect(compute).toHaveBeenCalledTimes(4)
    expect(get('a')).toBe(a)
    get('b')
    expect(compute).toHaveBeenCalledTimes(5)
  })

  // About two cache entries per month, so 1500 months go past the 2048-entry bound and evict.
  // (The bound itself is covered by the unit test above; this checks a calendar keeps working.)
  it('stays correct while scrolling past the cache bound', { timeout: 30_000 }, () => {
    const calendar = create()
    const first = calendar.getMonthModelAt(origin, 0)
    for (let offset = 1; offset <= 1500; offset += 1) calendar.getMonthModelAt(origin, offset)
    expect(calendar.getMonthModelAt(origin, 1500).label).toBe('March 2149')
    // Recent months are still memoized; the first one was evicted and is rebuilt equal.
    expect(calendar.getMonthModelAt(origin, 1499)).toBe(calendar.getMonthModelAt(origin, 1499))
    const rebuilt = calendar.getMonthModelAt(origin, 0)
    expect(rebuilt).not.toBe(first)
    const cells = (model: typeof first) =>
      model.weeks.flatMap((week) => week.days.map((day) => [day.id, day.label, day.date.getTime()]))
    expect(rebuilt.label).toBe(first.label)
    expect(cells(rebuilt)).toEqual(cells(first))
  })
})
