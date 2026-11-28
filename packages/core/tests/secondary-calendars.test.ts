import { describe, expect, it } from 'vitest'
import {
  createCalendar,
  dayViewFeature,
  monthViewFeature,
  type CalendarSystem,
  type DayCell,
  type SecondaryCalendarOption,
} from '../src/index'
import { createGregorianDateEngine } from '../src/temporal-gregorian'
import { engine, fixedClock } from './helpers'

const features = [monthViewFeature, dayViewFeature] as const
const march15 = new Date('2024-03-15T12:00:00Z')

function create(
  secondaryCalendars: readonly SecondaryCalendarOption[],
  calendarSystem?: CalendarSystem,
) {
  return createCalendar({
    dateEngine: engine,
    features,
    calendarSystem,
    timeZone: 'UTC',
    clock: fixedClock('2024-03-15T12:00:00Z'),
    initialState: { date: march15 },
    secondaryCalendars,
  })
}

function cell(calendar: ReturnType<typeof create>, iso: string): DayCell {
  const found = calendar
    .getMonthModel()
    .weeks.flatMap((week) => week.days)
    .find((day) => day.date.toISOString().startsWith(iso))
  if (found === undefined) throw new Error(`no cell for ${iso}`)
  return found
}

describe('secondary calendars', () => {
  it('shows the same civil day in a secondary calendar', () => {
    const day = cell(create(['hebrew']), '2024-03-15')
    expect(day.secondary).toHaveLength(1)
    const [hebrew] = day.secondary
    expect(hebrew?.calendarSystem).toBe('hebrew')
    expect(hebrew?.fields.monthCode).toBe('M06') // Adar II 5784
    expect(hebrew?.fields.day).toBe(5)
    expect(hebrew?.fields.year).toBe(5784)
    expect(hebrew?.isFirstDayOfMonth).toBe(false)
    expect(cell(create(['hebrew']), '2024-03-11').secondary[0]?.isFirstDayOfMonth).toBe(true)
  })

  it('keeps the option order and formats each calendar in its own locale', () => {
    const day = cell(
      create(['hebrew', { calendarSystem: 'chinese', locale: 'zh-CN' }]),
      '2024-03-15',
    )
    expect(day.secondary.map((item) => item.calendarSystem)).toEqual(['hebrew', 'chinese'])
    expect(day.secondary[0]?.monthLabel).toMatch(/Adar/)
    expect(day.secondary[1]?.fullLabel).toMatch(/[一-鿿]/u)
    expect(day.label).toBe('15') // the primary label is unchanged
  })

  it('applies a day adjustment to the secondary date only', () => {
    const plain = cell(create(['islamic-umalqura']), '2024-03-15').secondary[0]
    const adjusted = cell(
      create([{ calendarSystem: 'islamic-umalqura', dayAdjustment: -1 }]),
      '2024-03-15',
    )
    const previous = cell(create(['islamic-umalqura']), '2024-03-14').secondary[0]
    const date = (fields: DayCell['fields'] | undefined) =>
      fields && { year: fields.year, monthCode: fields.monthCode, day: fields.day }
    // The adjusted Hijri date is the previous day's; the weekday stays the civil day's.
    expect(date(adjusted.secondary[0]?.fields)).toEqual(date(previous?.fields))
    expect(date(adjusted.secondary[0]?.fields)).not.toEqual(date(plain?.fields))
    expect(adjusted.secondary[0]?.fields.dayOfWeek).toBe(plain?.fields.dayOfWeek)
    expect(adjusted.label).toBe('15')
  })

  it('labels the months of each secondary calendar that a month spans', () => {
    const month = create(['hebrew']).getMonthModel()
    expect(month.secondaryLabels).toHaveLength(1)
    // March 2024 runs from 20 Adar I to 21 Adar II 5784.
    expect(month.secondaryLabels[0]).toMatch(/Adar I\b.*Adar II/u)
    expect(create([]).getMonthModel().secondaryLabels).toEqual([])
  })

  it('decorates every view that has day cells', () => {
    const calendar = create(['persian'])
    calendar.setView('day')
    const model = calendar.getViewModel()
    if (model.view !== 'day') throw new Error('expected the day view')
    expect(model.day.secondary[0]?.calendarSystem).toBe('persian')
  })

  it('does not recompute models for an equal inline array', () => {
    const calendar = create(['hebrew'])
    const before = calendar.getMonthModel()
    calendar.setOptions((options) => ({ ...options, secondaryCalendars: ['hebrew'] }))
    expect(calendar.getMonthModel()).toBe(before)
    calendar.setOptions((options) => ({ ...options, secondaryCalendars: ['persian'] }))
    expect(calendar.getMonthModel()).not.toBe(before)
  })

  it('agrees with the primary calendar for every calendar system', () => {
    const date = new Date('2024-03-15T12:00:00Z')
    for (const system of engine.getSupportedCalendarSystems()) {
      if (system === 'gregory') continue
      const asSecondary = cell(create([system]), '2024-03-15').secondary[0]
      const primary = createCalendar({
        dateEngine: engine,
        features,
        calendarSystem: system,
        timeZone: 'UTC',
        clock: fixedClock('2024-03-15T12:00:00Z'),
        initialState: { date },
      })
      expect(asSecondary?.fields, system).toEqual(primary.getDateFields(date))
      expect(asSecondary?.fields.calendarSystem, system).toBe(system)
    }
  })

  it('rejects invalid configurations', () => {
    expect(() => create(['hebrew', 'hebrew'])).toThrow('more than once')
    expect(() => create(['gregory'])).toThrow('primary calendar system')
    expect(() => create([{ calendarSystem: 'hebrew', dayAdjustment: 0.5 }])).toThrow('integer')
    expect(() =>
      createCalendar({
        dateEngine: createGregorianDateEngine(),
        features,
        secondaryCalendars: ['hebrew'],
      }),
    ).toThrow(/hebrew/)
  })
})
