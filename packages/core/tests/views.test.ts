import { describe, expect, it } from 'vitest'
import {
  createCalendar,
  dayViewFeature,
  defineFeature,
  monthPickerViewFeature,
  monthViewFeature,
  weekViewFeature,
  yearViewFeature,
  yearsViewFeature,
  type StaticFeatureTypes,
} from '../src/index'
import { engine, fixedClock, iso } from './helpers'

const allViews = [
  dayViewFeature,
  weekViewFeature,
  monthViewFeature,
  monthPickerViewFeature,
  yearViewFeature,
  yearsViewFeature,
] as const
const clock = fixedClock('2024-03-15T12:00:00Z')
const date = (value: string) => new Date(`${value}T00:00:00Z`)
/** Intl range formatting uses thin and narrow no-break spaces around the dash. */
const plain = (value: string) => value.replace(/[\u2009\u202f\u00a0]/g, ' ')

function create(extra: Record<string, unknown> = {}) {
  return createCalendar({
    dateEngine: engine,
    features: allViews,
    clock,
    weekStartsOn: 1,
    initialState: { date: date('2024-03-15') },
    ...extra,
  })
}

describe('day view', () => {
  it('models one civil day with its elapsed length', () => {
    const calendar = create({
      timeZone: 'America/New_York',
      initialState: { date: new Date('2026-03-08T12:00:00Z'), view: 'day' },
    })
    const day = calendar.getDayModel()
    expect(day.dayKey).toBe('gregory:2026-03-08')
    expect(day.durationMinutes).toBe(23 * 60)
    calendar.next()
    expect(calendar.getDayModel().durationMinutes).toBe(24 * 60)
    expect(calendar.getVisibleRange().period.start.toISOString()).toBe('2026-03-09T04:00:00.000Z')
  })
})

describe('week view', () => {
  it('builds full weeks and workweeks', () => {
    const calendar = create({ initialState: { date: date('2024-03-15'), view: 'week' } })
    const week = calendar.getWeekModel()
    expect(week.days.map((day) => day.fields.day)).toEqual([11, 12, 13, 14, 15, 16, 17])
    expect(plain(week.label)).toBe('Mar 11 – 17, 2024')
    calendar.next()
    expect(calendar.getWeekModel().days[0]?.fields.day).toBe(18)

    const workweek = create({ visibleWeekdays: [1, 2, 3, 4, 5], weekNumbering: 'iso' })
    const model = workweek.getWeekModel()
    expect(model.days.map((day) => day.fields.dayOfWeek)).toEqual([1, 2, 3, 4, 5])
    expect(plain(model.label)).toBe('Mar 11 – 15, 2024')
    expect(model.weekNumber).toEqual({ system: 'iso', week: 11, year: 2024 })
  })

  it('respects the first day of the week', () => {
    const calendar = create({ weekStartsOn: 6 })
    expect(calendar.getWeekModel().days[0]?.dayKey).toBe('gregory:2024-03-09')
  })
})

describe('multi-month view', () => {
  it('shows consecutive months with a configurable step', () => {
    const calendar = create({
      numberOfMonths: 2,
      monthStep: 2,
      initialState: { date: date('2024-03-15'), view: 'month' },
    })
    expect(calendar.getMonthModels().map((month) => month.monthCode)).toEqual(['M03', 'M04'])
    const range = calendar.getVisibleRange()
    expect(iso(range.period.start)).toBe('2024-03-01T00:00:00.000Z')
    expect(iso(range.period.end)).toBe('2024-05-01T00:00:00.000Z')
    calendar.next()
    expect(calendar.getMonthModels().map((month) => month.monthCode)).toEqual(['M05', 'M06'])
  })

  it('selects ranges across months and flags duplicate days consistently', () => {
    const calendar = create({
      numberOfMonths: 2,
      selectionMode: 'range',
      // Sunday-first: the March 2024 grid ends on April 6, so April 1 appears in both grids.
      weekStartsOn: 0,
      initialState: { date: date('2024-03-15'), view: 'month' },
    })
    calendar.select(date('2024-03-30'))
    calendar.select(date('2024-04-02'))
    const flagged = calendar
      .getMonthModels()
      .flatMap((month) => month.weeks.flatMap((week) => week.days))
      .filter((day) => day.dayKey === 'gregory:2024-04-01')
    expect(flagged).toHaveLength(2)
    expect(flagged.every((day) => day.isInRange)).toBe(true)
    expect(new Set(flagged.map((day) => day.id)).size).toBe(2)
  })

  it('handles Hebrew leap months', () => {
    const calendar = create({
      calendarSystem: 'hebrew',
      numberOfMonths: 3,
      initialState: { date: date('2024-01-15') },
    })
    expect(calendar.getMonthModels().map((month) => month.monthCode)).toEqual([
      'M05',
      'M05L',
      'M06',
    ])
  })
})

describe('month picker view', () => {
  it('lists all months of the calendar year, including leap months', () => {
    const calendar = create({
      calendarSystem: 'hebrew',
      initialState: { date: date('2024-03-15'), view: 'month-picker' },
    })
    const model = calendar.getMonthPickerModel()
    expect(model.months.map((month) => month.monthCode)).toEqual([
      'M01',
      'M02',
      'M03',
      'M04',
      'M05',
      'M05L',
      'M06',
      'M07',
      'M08',
      'M09',
      'M10',
      'M11',
      'M12',
    ])
    expect(model.months.filter((month) => month.isLeapMonth).map((month) => month.label)).toEqual([
      'Adar I',
    ])
    expect(model.months.filter((month) => month.isCurrent).map((month) => month.monthCode)).toEqual(
      ['M06'],
    )
    expect(model.year).toMatchObject({ year: 5784, monthsInYear: 13, inLeapYear: true })
    calendar.next()
    expect(calendar.getMonthPickerModel().months).toHaveLength(12)
  })

  it('selects months and navigates to them', () => {
    const calendar = create({
      selectionMode: 'single',
      selectionGranularity: 'month',
      initialState: { date: date('2024-03-15'), view: 'month-picker' },
    })
    const june = calendar.getMonthPickerModel().months[5]
    june?.select()
    expect(calendar.getSelection()).toEqual(date('2024-06-01'))
    expect(calendar.getMonthPickerModel().months[5]?.isSelected).toBe(true)
    june?.goTo()
    expect(iso(calendar.getDate())).toBe('2024-06-01T00:00:00.000Z')
  })

  it('disables months outside the bounds', () => {
    const calendar = create({ minDate: date('2024-03-10'), maxDate: date('2024-05-01') })
    const disabled = calendar.getMonthPickerModel().months.map((month) => month.isDisabled)
    expect(disabled).toEqual([
      true,
      true,
      false,
      false,
      false,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
    ])
  })
})

describe('year view', () => {
  it('contains a grid for every month of a 13-month year', () => {
    const calendar = create({
      calendarSystem: 'coptic',
      initialState: { date: date('2024-03-15'), view: 'year' },
    })
    const model = calendar.getYearModel()
    expect(model.months).toHaveLength(13)
    expect(model.months[12]?.daysInMonth).toBeLessThanOrEqual(6)
    expect(model.year.monthsInYear).toBe(13)
  })

  it('requires the month view feature', () => {
    expect(() => createCalendar({ dateEngine: engine, features: [yearViewFeature] })).toThrow(
      'requires feature "month-view"',
    )
  })
})

describe('years view', () => {
  it('pages years and marks the current one', () => {
    const calendar = create({
      yearCount: 12,
      initialState: { date: date('2024-03-15'), view: 'years' },
    })
    const model = calendar.getYearsModel()
    expect(model.years.map((year) => year.year)).toEqual(
      Array.from({ length: 12 }, (_, index) => 2016 + index),
    )
    expect(plain(model.label)).toBe('2016 – 2027')
    expect(model.years.filter((year) => year.isCurrent).map((year) => year.year)).toEqual([2024])
    calendar.next()
    expect(calendar.getYearsModel().years[0]?.year).toBe(2028)
  })

  it('represents Japanese era transitions without duplicating years', () => {
    const calendar = create({
      calendarSystem: 'japanese',
      yearCount: 4,
      initialState: { date: date('2019-06-01'), view: 'years' },
    })
    const years = calendar.getYearsModel().years
    expect(years.map((year) => year.year)).toEqual([2016, 2017, 2018, 2019])
    const transition = years.find((year) => year.year === 2019)
    expect(transition?.eras.map((era) => `${era.era} ${era.eraYear}`)).toEqual([
      'heisei 31',
      'reiwa 1',
    ])
    expect(transition?.eras[1]?.start.toISOString()).toBe('2019-05-01T00:00:00.000Z')
  })
})

describe('custom views', () => {
  interface ThreeDayModel {
    readonly view: 'three-day'
    readonly days: readonly string[]
  }
  const threeDayFeature = defineFeature<
    StaticFeatureTypes<{ views: 'three-day'; viewModel: ThreeDayModel }>
  >({
    name: 'three-day',
    views: [
      {
        id: 'three-day',
        getPeriod: (context, anchor) => ({
          start: anchor,
          end: context.engine.add(anchor, { days: 3 }),
        }),
        navigate: (context, request) =>
          context.engine.add(request.anchor, { days: 3 * request.direction }),
        getModel: (context) => {
          const anchor = context.getAnchor()
          return {
            view: 'three-day',
            days: [0, 1, 2].map((offset) =>
              context.engine.toKey(context.engine.add(anchor, { days: offset })),
            ),
          }
        },
      },
    ],
  })

  it('plugs into navigation, visible ranges and view models', () => {
    const calendar = createCalendar({
      dateEngine: engine,
      features: [monthViewFeature, threeDayFeature],
      initialState: { date: date('2024-02-28'), view: 'three-day' },
    })
    const model = calendar.getViewModel()
    expect(model.view === 'three-day' ? model.days : []).toEqual([
      'gregory:2024-02-28',
      'gregory:2024-02-29',
      'gregory:2024-03-01',
    ])
    calendar.next()
    expect(iso(calendar.getVisibleRange().period.start)).toBe('2024-03-02T00:00:00.000Z')
    expect(calendar.getViews()).toEqual(['month', 'three-day'])
  })
})

describe('view switching', () => {
  it('keeps the anchor and computes each view period', () => {
    const calendar = create()
    const periods: string[] = []
    for (const view of calendar.getViews()) {
      calendar.setView(view)
      const { period } = calendar.getVisibleRange()
      periods.push(`${view}:${iso(period.start).slice(0, 10)}..${iso(period.end).slice(0, 10)}`)
    }
    expect(periods).toEqual([
      'day:2024-03-15..2024-03-16',
      'week:2024-03-11..2024-03-18',
      'month:2024-03-01..2024-04-01',
      'month-picker:2024-01-01..2025-01-01',
      'year:2024-01-01..2025-01-01',
      'years:2016-01-01..2028-01-01',
    ])
    expect(iso(calendar.getDate())).toBe('2024-03-15T00:00:00.000Z')
  })
})
