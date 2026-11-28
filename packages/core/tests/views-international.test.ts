import { describe, expect, it } from 'vitest'
import {
  createCalendar,
  dayViewFeature,
  knownCalendarSystems,
  monthPickerViewFeature,
  monthViewFeature,
  weekViewFeature,
  yearViewFeature,
  yearsViewFeature,
  type CalendarSystem,
} from '../src/index'
import { engine, fixedClock } from './helpers'

const features = [
  dayViewFeature,
  weekViewFeature,
  monthViewFeature,
  monthPickerViewFeature,
  yearViewFeature,
  yearsViewFeature,
] as const

function create(
  calendarSystem: CalendarSystem,
  view: 'day' | 'week' | 'month' | 'month-picker' | 'year' | 'years',
) {
  return createCalendar({
    dateEngine: engine,
    features,
    calendarSystem,
    timeZone: 'Asia/Kathmandu',
    locale: 'en',
    clock: fixedClock('2025-06-15T12:00:00Z'),
    selectionMode: 'single',
    initialState: { date: new Date('2025-06-15T12:00:00Z'), view },
  })
}

describe.each(knownCalendarSystems)('%s', (calendarSystem) => {
  it('day view walks a whole year without duplicating or skipping days', () => {
    const calendar = create(calendarSystem, 'day')
    const { daysInYear } = calendar.getDateFields(calendar.getDate())
    const keys = new Set<string>()
    let previous = calendar.getDayModel()
    keys.add(previous.dayKey)
    for (let index = 1; index < daysInYear; index++) {
      calendar.next()
      const day = calendar.getDayModel()
      expect(day.date.getTime()).toBe(previous.end.getTime())
      keys.add(day.dayKey)
      previous = day
    }
    expect(keys.size).toBe(daysInYear)
  })

  it('week view produces contiguous weeks starting on weekStartsOn', () => {
    const calendar = create(calendarSystem, 'week')
    const { weekStartsOn } = calendar.getLocalization()
    let previousEnd: number | undefined
    for (let index = 0; index < 60; index++) {
      const week = calendar.getWeekModel()
      expect(week.days).toHaveLength(7)
      expect(week.days[0]?.fields.dayOfWeek).toBe(weekStartsOn)
      if (previousEnd !== undefined) expect(week.start.getTime()).toBe(previousEnd)
      previousEnd = week.end.getTime()
      calendar.next()
    }
  })

  it('month picker tiles each calendar year with monthsInYear months', () => {
    const calendar = create(calendarSystem, 'month-picker')
    for (let index = 0; index < 4; index++) {
      const model = calendar.getMonthPickerModel()
      expect(model.months).toHaveLength(model.year.monthsInYear)
      expect(new Set(model.months.map((month) => month.monthCode)).size).toBe(model.months.length)
      expect(model.months[0]?.start.getTime()).toBe(model.year.start.getTime())
      expect(model.months.at(-1)?.end.getTime()).toBe(model.year.end.getTime())
      model.months.forEach((month, position) => {
        const next = model.months[position + 1]
        if (next !== undefined) expect(month.end.getTime()).toBe(next.start.getTime())
      })
      calendar.next()
    }
  })

  it('year view renders every day of every month exactly once', () => {
    const model = create(calendarSystem, 'year').getYearModel()
    expect(model.months).toHaveLength(model.year.monthsInYear)
    const inMonthDays = model.months.flatMap((month) =>
      month.weeks.flatMap((week) => week.days).filter((day) => !day.isOutsideMonth),
    )
    expect(inMonthDays).toHaveLength(model.year.daysInYear)
    expect(new Set(inMonthDays.map((day) => day.dayKey)).size).toBe(model.year.daysInYear)
  })

  it('years view pages are contiguous and never duplicate a year', () => {
    const calendar = create(calendarSystem, 'years')
    const ids = new Set<string>()
    let previousEnd: number | undefined
    for (let page = 0; page < 3; page++) {
      for (const year of calendar.getYearsModel().years) {
        expect(ids.has(year.id)).toBe(false)
        ids.add(year.id)
        if (previousEnd !== undefined) expect(year.start.getTime()).toBe(previousEnd)
        previousEnd = year.end.getTime()
      }
      calendar.next()
    }
    expect(ids.size).toBe(36)
  })

  it('selects exactly one month cell with month granularity', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features,
      calendarSystem,
      locale: 'en',
      selectionMode: 'single',
      selectionGranularity: 'month',
      initialState: { date: new Date('2025-06-15T12:00:00Z'), view: 'month-picker' },
    })
    calendar.getMonthPickerModel().months.at(-1)?.select()
    const selected = calendar.getMonthPickerModel().months.filter((month) => month.isSelected)
    expect(selected).toHaveLength(1)
    expect(selected[0]?.start.getTime()).toBe(calendar.getSelection()?.getTime())
  })
})
