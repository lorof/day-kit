import { describe, expect, it } from 'vitest'
import { createCalendar, monthViewFeature } from '../src/index'
import { engine, fixedClock, iso } from './helpers'

const features = [monthViewFeature] as const

function create(
  date: string,
  extra: Partial<Parameters<typeof createCalendar<typeof features>>[0]> = {},
) {
  return createCalendar({
    dateEngine: engine,
    features,
    clock: fixedClock('2024-03-15T12:00:00Z'),
    initialState: { date: new Date(date) },
    ...extra,
  })
}

describe('month navigation', () => {
  it('preserves the intended day of month through short months', () => {
    const calendar = create('2024-01-31T00:00:00Z')
    const visited: string[] = []
    for (let index = 0; index < 4; index++) {
      calendar.next()
      visited.push(iso(calendar.getDate()).slice(0, 10))
    }
    expect(visited).toEqual(['2024-02-29', '2024-03-31', '2024-04-30', '2024-05-31'])
    calendar.previous()
    expect(iso(calendar.getDate()).slice(0, 10)).toBe('2024-04-30')
  })

  it('resets the preferred day when the date is set directly', () => {
    const calendar = create('2024-01-31T00:00:00Z')
    calendar.next()
    calendar.goToDate(new Date('2024-02-29T00:00:00Z'))
    calendar.next()
    expect(iso(calendar.getDate()).slice(0, 10)).toBe('2024-03-29')
  })

  it('supports a configurable month step', () => {
    const calendar = create('2024-01-15T00:00:00Z', { monthStep: 3 })
    calendar.next()
    expect(iso(calendar.getDate()).slice(0, 10)).toBe('2024-04-15')
  })

  it('navigates Hebrew months, including the leap month Adar I', () => {
    // 1 Shevat 5784 = 2024-01-11; the next months are Adar I (M05L) and Adar II (M06).
    const calendar = create('2024-01-11T00:00:00Z', { calendarSystem: 'hebrew' })
    const codes: string[] = []
    for (let index = 0; index < 3; index++) {
      calendar.next()
      codes.push(calendar.getMonthModel().monthCode)
    }
    expect(codes).toEqual(['M05L', 'M06', 'M07'])
    expect(calendar.getMonthModel().isLeapMonth).toBe(false)
  })

  it('goes to today using the injected clock', () => {
    const calendar = create('2020-01-01T00:00:00Z', { timeZone: 'America/New_York' })
    calendar.today()
    expect(iso(calendar.getDate())).toBe('2024-03-15T04:00:00.000Z')
    expect(iso(calendar.getToday())).toBe('2024-03-15T04:00:00.000Z')
  })
})

describe('navigation constraints', () => {
  const bounds = {
    minDate: new Date('2024-01-20T00:00:00Z'),
    maxDate: new Date('2024-03-10T00:00:00Z'),
  }

  it('stops at periods outside the bounds and clamps the anchor', () => {
    const calendar = create('2024-02-15T00:00:00Z', bounds)
    expect(calendar.canNavigateNext()).toBe(true)
    calendar.next()
    expect(iso(calendar.getDate()).slice(0, 10)).toBe('2024-03-10')
    expect(calendar.canNavigateNext()).toBe(false)
    calendar.next()
    expect(iso(calendar.getDate()).slice(0, 10)).toBe('2024-03-10')
    calendar.previous()
    calendar.previous()
    expect(iso(calendar.getDate()).slice(0, 10)).toBe('2024-01-20')
    expect(calendar.canNavigatePrevious()).toBe(false)
  })

  it('reports no navigation when clamping would keep the same visible period', () => {
    // Two months from March: stepping back targets Feb 13, which clamps to minDate (Mar 13), so
    // the view would stay on March. The step must be reported as impossible and do nothing.
    const calendar = create('2024-03-20T00:00:00Z', {
      numberOfMonths: 2,
      minDate: new Date('2024-03-13T00:00:00Z'),
    })
    expect(calendar.canNavigatePrevious()).toBe(false)
    calendar.previous()
    expect(iso(calendar.getDate()).slice(0, 10)).toBe('2024-03-20')
    expect(calendar.canNavigateNext()).toBe(true)
  })

  it('clamps goToDate into the bounds', () => {
    const calendar = create('2024-02-15T00:00:00Z', bounds)
    calendar.goToDate(new Date('2030-01-01T00:00:00Z'))
    expect(iso(calendar.getDate()).slice(0, 10)).toBe('2024-03-10')
  })

  it('rejects min after max', () => {
    expect(() =>
      create('2024-02-15T00:00:00Z', { minDate: bounds.maxDate, maxDate: bounds.minDate }),
    ).toThrow('minDate must not be after maxDate.')
  })
})

describe('calendar and time-zone switching', () => {
  it('preserves the absolute anchor when switching calendar systems', () => {
    const calendar = create('2024-03-11T00:00:00Z')
    const before = calendar.getDate().getTime()
    calendar.setOptions((previous) => ({ ...previous, calendarSystem: 'persian' }))
    expect(calendar.getDate().getTime()).toBe(before)
    expect(calendar.getMonthModel().monthCode).toBe('M12')
    calendar.setOptions((previous) => ({ ...previous, calendarSystem: 'islamic-umalqura' }))
    expect(calendar.getDate().getTime()).toBe(before)
    expect(calendar.getDateFields(calendar.getDate())).toMatchObject({ monthCode: 'M09', day: 1 })
  })

  it('preserves the civil day when switching time zones and reports the new Date', () => {
    const changes: string[] = []
    const calendar = create('2024-06-01T00:00:00Z', {
      onDateChange: (date, change) => changes.push(`${change.reason}:${iso(date)}`),
    })
    calendar.setOptions((previous) => ({ ...previous, timeZone: 'Asia/Tashkent' }))
    expect(iso(calendar.getDate())).toBe('2024-05-31T19:00:00.000Z')
    expect(changes).toEqual(['time-zone-change:2024-05-31T19:00:00.000Z'])
  })

  it('defers option-driven transitions when notify is false', () => {
    const changes: string[] = []
    const calendar = create('2024-06-01T00:00:00Z', {
      onDateChange: (date) => changes.push(iso(date)),
    })
    calendar.setOptions((previous) => ({ ...previous, timeZone: 'Asia/Tashkent' }), {
      notify: false,
    })
    expect(changes).toEqual([])
    expect(iso(calendar.getDate())).toBe('2024-05-31T19:00:00.000Z')
    // A framework render reads the state before the options are committed.
    expect(iso(calendar.getState().date)).toBe('2024-05-31T19:00:00.000Z')
    calendar.commitOptions()
    expect(changes).toEqual(['2024-05-31T19:00:00.000Z'])
  })
})
