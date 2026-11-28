import { describe, expect, it } from 'vitest'
import { createCalendar, knownCalendarSystems, monthViewFeature } from '../src/index'
import { engine, fixedClock } from './helpers'

const features = [monthViewFeature] as const
const zones = ['UTC', 'America/New_York', 'Asia/Kathmandu', 'Australia/Lord_Howe'] as const

describe.each(knownCalendarSystems)('month view in %s', (calendarSystem) => {
  it.each(zones)('covers every month of a year exactly once (%s)', (timeZone) => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      calendarSystem,
      timeZone,
      locale: 'en',
      clock: fixedClock('2025-06-15T12:00:00Z'),
      initialState: { date: new Date('2025-06-15T12:00:00Z') },
    })
    const start = calendar.getMonthModel()
    const seenMonths = new Set<string>()
    let model = start
    // Walk forward until the same month code appears in the following year.
    for (let guard = 0; guard < 20; guard++) {
      expect(seenMonths.has(model.id)).toBe(false)
      seenMonths.add(model.id)
      const days = model.weeks.flatMap((week) => week.days)
      const inMonth = days.filter((day) => !day.isOutsideMonth)
      expect(inMonth.map((day) => day.fields.day)).toEqual(
        Array.from({ length: model.daysInMonth }, (_, index) => index + 1),
      )
      expect(inMonth.every((day) => day.fields.monthCode === model.monthCode)).toBe(true)
      for (const week of model.weeks) {
        expect(week.days).toHaveLength(7)
        expect(week.days[0]?.fields.dayOfWeek).toBe(calendar.getLocalization().weekStartsOn)
      }
      for (let index = 1; index < days.length; index++) {
        const previous = days[index - 1]
        const current = days[index]
        if (previous === undefined || current === undefined) continue
        expect(current.date.getTime()).toBeGreaterThan(previous.date.getTime())
      }
      calendar.next()
      model = calendar.getMonthModel()
      if (model.monthCode === start.monthCode && model.year === start.year + 1) break
    }
    expect(seenMonths.size).toBe(start.monthsInYear)
  })

  it('labels months with the calendar, never silently as Gregorian', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      calendarSystem,
      locale: 'en',
      initialState: { date: new Date('2025-06-15T12:00:00Z') },
    })
    const model = calendar.getMonthModel()
    const expected = new Intl.DateTimeFormat('en', {
      calendar: calendarSystem,
      timeZone: 'UTC',
      year: 'numeric',
      month: 'long',
    }).format(new Date('2025-06-15T12:00:00Z'))
    expect(model.label).toBe(expected)
  })
})
