import { describe, expect, it } from 'vitest'
import { createCalendar, monthViewFeature, type MonthViewOptions } from '../src/index'
import { engine, fixedClock, iso } from './helpers'

const features = [monthViewFeature] as const

function month(date: string, extra: MonthViewOptions & Record<string, unknown> = {}) {
  return createCalendar({
    dateEngine: engine,
    features,
    clock: fixedClock('2024-03-15T12:00:00Z'),
    weekStartsOn: 1,
    initialState: { date: new Date(date) },
    ...extra,
  })
}

describe('month model (Gregorian)', () => {
  it('builds March 2024 with Monday-first weeks and outside days', () => {
    const model = month('2024-03-15T00:00:00Z').getMonthModel()
    expect(model).toMatchObject({
      id: 'month:gregory:2024-03-01',
      calendarSystem: 'gregory',
      year: 2024,
      month: 3,
      monthCode: 'M03',
      daysInMonth: 31,
      monthsInYear: 12,
      label: 'March 2024',
      era: 'ce',
      eraYear: 2024,
    })
    expect(iso(model.start)).toBe('2024-03-01T00:00:00.000Z')
    expect(iso(model.end)).toBe('2024-04-01T00:00:00.000Z')
    expect(model.weeks).toHaveLength(5)
    expect(model.weekdays.map((day) => day.shortLabel)).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ])
    const firstRow = model.weeks[0]?.days ?? []
    expect(firstRow.map((day) => day.label)).toEqual(['26', '27', '28', '29', '1', '2', '3'])
    expect(firstRow.map((day) => day.isOutsideMonth)).toEqual([
      true,
      true,
      true,
      true,
      false,
      false,
      false,
    ])
    const today = model.weeks.flatMap((week) => week.days).filter((day) => day.isToday)
    expect(today.map((day) => day.dayKey)).toEqual(['gregory:2024-03-15'])
    expect(today[0]?.fullLabel).toBe('Friday, March 15, 2024')
  })

  it('uses fixed week counts without truncating', () => {
    expect(month('2024-03-15T00:00:00Z', { fixedWeeks: true }).getMonthModel().weeks).toHaveLength(
      6,
    )
    // February 2021 starts on Monday and has exactly 4 Monday-first weeks.
    expect(month('2021-02-10T00:00:00Z').getMonthModel().weeks).toHaveLength(4)
    expect(month('2021-02-10T00:00:00Z', { fixedWeeks: 2 }).getMonthModel().weeks).toHaveLength(4)
  })

  it('computes ISO and locale week numbers', () => {
    const isoWeeks = month('2021-01-10T00:00:00Z', { weekNumbering: 'iso' }).getMonthModel()
    expect(isoWeeks.weeks.map((week) => week.weekNumber)).toEqual([
      { system: 'iso', week: 53, year: 2020 },
      { system: 'iso', week: 1, year: 2021 },
      { system: 'iso', week: 2, year: 2021 },
      { system: 'iso', week: 3, year: 2021 },
      { system: 'iso', week: 4, year: 2021 },
    ])
    const us = createCalendar({
      dateEngine: engine,
      features,
      locale: 'en-US',
      weekStartsOn: 0,
      minimalDaysInFirstWeek: 1,
      weekNumbering: 'locale',
      initialState: { date: new Date('2021-01-10T00:00:00Z') },
    }).getMonthModel()
    expect(us.weeks.map((week) => week.weekNumber?.week)).toEqual([1, 2, 3, 4, 5, 6])
    expect(us.weeks[0]?.weekNumber).toEqual({ system: 'locale', week: 1, year: 2021 })
  })

  it('marks days outside min/max as disabled', () => {
    const model = month('2024-03-15T00:00:00Z', {
      minDate: new Date('2024-03-05T00:00:00Z'),
      maxDate: new Date('2024-03-20T00:00:00Z'),
    }).getMonthModel()
    const days = model.weeks.flatMap((week) => week.days).filter((day) => !day.isOutsideMonth)
    expect(days.filter((day) => !day.isDisabled).map((day) => day.fields.day)).toEqual(
      Array.from({ length: 16 }, (_, index) => index + 5),
    )
  })

  it('marks weekends from options', () => {
    const model = month('2024-03-15T00:00:00Z', { weekendDays: [5, 6] }).getMonthModel()
    expect(model.weekdays.filter((day) => day.isWeekend).map((day) => day.weekday)).toEqual([5, 6])
  })

  it('reports visible ranges with and without outside days', () => {
    const range = month('2024-03-15T00:00:00Z').getVisibleRange()
    expect(iso(range.period.start)).toBe('2024-03-01T00:00:00.000Z')
    expect(iso(range.rendered.start)).toBe('2024-02-26T00:00:00.000Z')
    expect(iso(range.rendered.end)).toBe('2024-04-01T00:00:00.000Z')
    const inside = month('2024-03-15T00:00:00Z', { showOutsideDays: false }).getVisibleRange()
    expect(iso(inside.rendered.start)).toBe('2024-03-01T00:00:00.000Z')
  })
})

describe('month model and time zones', () => {
  it('exposes the start of each civil day in the configured zone across DST', () => {
    const model = month('2026-03-15T12:00:00Z', { timeZone: 'America/New_York' }).getMonthModel()
    const days = model.weeks.flatMap((week) => week.days)
    const byKey = new Map(days.map((day) => [day.dayKey, iso(day.date)]))
    expect(byKey.get('gregory:2026-03-07')).toBe('2026-03-07T05:00:00.000Z')
    expect(byKey.get('gregory:2026-03-08')).toBe('2026-03-08T05:00:00.000Z')
    expect(byKey.get('gregory:2026-03-09')).toBe('2026-03-09T04:00:00.000Z')
  })

  it('keeps the skipped Apia day as a disabled cell with its own label', () => {
    const model = month('2011-12-15T12:00:00Z', { timeZone: 'Pacific/Apia' }).getMonthModel()
    const days = model.weeks.flatMap((week) => week.days)
    const skipped = days.find((day) => day.dayKey === 'gregory:2011-12-30')
    const next = days.find((day) => day.dayKey === 'gregory:2011-12-31')
    expect(skipped).toMatchObject({ isSkipped: true, isDisabled: true, label: '30' })
    expect(skipped?.date.getTime()).toBe(next?.date.getTime())
    expect(new Set(days.map((day) => day.id)).size).toBe(days.length)
  })
})

describe('memoization', () => {
  it('reuses models until a dependency changes', () => {
    const calendar = month('2024-03-15T00:00:00Z')
    const first = calendar.getMonthModel()
    expect(calendar.getMonthModel()).toBe(first)
    calendar.goToDate(new Date('2024-03-20T00:00:00Z'))
    expect(calendar.getMonthModel()).toBe(first)
    calendar.setOptions((previous) => ({ ...previous, locale: 'de-DE' }))
    const german = calendar.getMonthModel()
    expect(german).not.toBe(first)
    expect(german.label).toBe('März 2024')
    expect(german.weeks[0]?.days[0]?.fields).toBe(first.weeks[0]?.days[0]?.fields)
  })
})
