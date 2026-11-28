import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  createCalendar,
  eventsFeature,
  monthViewFeature,
  timeGridFeature,
  weekViewFeature,
  type CalendarSystem,
  type CalendarSystemOption,
  type DayCell,
} from '../src/index'
import { engine, fixedClock } from './helpers'

const events = eventsFeature()
const features = [monthViewFeature, weekViewFeature, timeGridFeature, events] as const
const timeZone = 'Asia/Riyadh'
const today = '2024-03-15T12:00:00Z'

function create(calendarSystem: CalendarSystemOption, date = today) {
  return createCalendar({
    dateEngine: engine,
    features,
    calendarSystem,
    timeZone,
    clock: fixedClock(today),
    initialState: { date: new Date(date) },
    selectionMode: 'single',
    events: [{ id: 'trip', start: new Date('2024-03-20T00:00:00+03:00'), allDay: true }],
  })
}

const cells = (calendar: ReturnType<typeof create>): DayCell[] =>
  calendar
    .getMonthModel()
    .weeks.flatMap((week) => week.days)
    .filter((day) => !day.isOutsideMonth)

const ymd = (day: DayCell) => [day.fields.year, day.fields.monthCode, day.fields.day]
const civil = (date: Date) => date.toISOString()

describe('dayAdjustment of the primary calendar', () => {
  const plain = create('islamic-umalqura')
  const adjusted = create({ calendarSystem: 'islamic-umalqura', dayAdjustment: -1 })

  it('shows the calendar date of the previous civil day, on the same weekday', () => {
    const plainByCivil = new Map(
      plain
        .getMonthModel()
        .weeks.flatMap((week) => week.days)
        .map((day) => [civil(day.date), day]),
    )
    for (const day of adjusted.getMonthModel().weeks.flatMap((week) => week.days)) {
      const previousCivil = new Date(day.date.getTime() - 86_400_000)
      const previous = plainByCivil.get(civil(previousCivil))
      if (previous !== undefined) expect(ymd(day)).toEqual(ymd(previous))
      const same = plainByCivil.get(civil(day.date))
      if (same !== undefined) expect(day.fields.dayOfWeek).toBe(same.fields.dayOfWeek)
    }
  })

  it('starts each month one civil day later', () => {
    const plainFirst = cells(plain)[0]
    const adjustedFirst = cells(adjusted)[0]
    expect(adjusted.getMonthModel().monthCode).toBe(plain.getMonthModel().monthCode)
    expect(adjustedFirst?.date.getTime()).toBe((plainFirst?.date.getTime() ?? 0) + 86_400_000)
    expect(adjustedFirst?.fields.day).toBe(1)
  })

  it('keeps today, selection, events and time grids on the same civil days', () => {
    const todayCell = (calendar: ReturnType<typeof create>) =>
      calendar
        .getMonthModel()
        .weeks.flatMap((week) => week.days)
        .find((day) => day.isToday)
    expect(civil(todayCell(adjusted)?.date ?? new Date(0))).toBe(
      civil(todayCell(plain)?.date ?? new Date(0)),
    )
    expect(civil(adjusted.getToday())).toBe(civil(plain.getToday()))

    const target = new Date('2024-03-18T09:00:00+03:00')
    adjusted.select(target)
    plain.select(target)
    expect(adjusted.getSelection()).toEqual(plain.getSelection())
    const selected = cells(adjusted).find((day) => day.isSelected)
    expect(selected?.date).toEqual(plain.getSelection())

    expect(adjusted.getEventsForDate(new Date('2024-03-20T12:00:00+03:00'))).toHaveLength(1)
    expect(adjusted.getEventsForDate(new Date('2024-03-19T12:00:00+03:00'))).toHaveLength(0)

    const column = adjusted.getTimeGridColumn(target)
    expect(column.start).toEqual(plain.getTimeGridColumn(target).start)
    expect(column.durationMinutes).toBe(1440)
  })

  it('keeps week views on the same civil days', () => {
    const weekDays = (calendar: ReturnType<typeof create>) => {
      calendar.setView('week')
      return calendar.getWeekModel().days.map((day) => civil(day.date))
    }
    expect(weekDays(create({ calendarSystem: 'islamic-umalqura', dayAdjustment: 2 }))).toEqual(
      weekDays(create('islamic-umalqura')),
    )
  })

  it('round-trips civil days for any calendar and adjustment', () => {
    const systems: CalendarSystem[] = ['islamic-umalqura', 'islamic-civil', 'hebrew', 'persian']
    fc.assert(
      fc.property(
        fc.constantFrom(...systems),
        fc.integer({ min: -2, max: 2 }),
        fc.integer({ min: -2000, max: 2000 }),
        (system, dayAdjustment, offset) => {
          const date = new Date(Date.parse(today) + offset * 86_400_000)
          const calendar = create({ calendarSystem: system, dayAdjustment }, date.toISOString())
          const reference = create(system, date.toISOString())
          // The anchor is the same civil day; only the calendar date differs, by the adjustment.
          expect(calendar.getDate()).toEqual(reference.getDate())
          const shifted = new Date(reference.getDate().getTime() + dayAdjustment * 86_400_000)
          const expected = reference.getDateFields(shifted)
          const actual = calendar.getDateFields(calendar.getDate())
          expect([actual.year, actual.monthCode, actual.day]).toEqual([
            expected.year,
            expected.monthCode,
            expected.day,
          ])
        },
      ),
      { numRuns: 60 },
    )
  })

  it('follows a changed adjustment on a live calendar', () => {
    const calendar = create('islamic-umalqura')
    const before = calendar.getDateFields(calendar.getDate())
    const firstBefore = cells(calendar)[0]?.date.getTime() ?? 0
    calendar.setOptions((options) => ({
      ...options,
      calendarSystem: { calendarSystem: 'islamic-umalqura', dayAdjustment: -1 },
    }))
    const after = calendar.getDateFields(calendar.getDate())
    expect(after.day).not.toBe(before.day)
    expect(
      calendar
        .getMonthModel()
        .weeks.flatMap((week) => week.days)
        .some((d) => d.isToday),
    ).toBe(true)
    const firstAfter = cells(calendar)[0]?.date.getTime() ?? 0
    expect(firstAfter - firstBefore).toBe(86_400_000)
  })

  it('labels the civil weekday next to the adjusted date', () => {
    const civilSaturday = new Date('2024-03-16T12:00:00+03:00')
    const day = (calendar: ReturnType<typeof create>) =>
      cells(calendar).find(
        (cell) => cell.date.getTime() === new Date('2024-03-16T00:00:00+03:00').getTime(),
      )
    const shifted = day(create({ calendarSystem: 'islamic-umalqura', dayAdjustment: -1 }))
    expect(shifted?.fullLabel.startsWith('Saturday')).toBe(true)
    expect(civilSaturday.getUTCDay()).toBe(6)
    const headers = create({ calendarSystem: 'islamic-umalqura', dayAdjustment: -1 })
      .getMonthModel()
      .weekdays.map((weekday) => weekday.longLabel)
    expect(headers).toEqual(
      create('islamic-umalqura')
        .getMonthModel()
        .weekdays.map((w) => w.longLabel),
    )
  })

  it('rejects a non-integer adjustment', () => {
    expect(() => create({ calendarSystem: 'hebrew', dayAdjustment: 1.5 })).toThrow('integer')
  })
})
