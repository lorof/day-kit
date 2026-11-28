import { describe, expect, it } from 'vitest'
import {
  DateRangeError,
  InvalidDateError,
  createInterval,
  dateFromInstant,
  getLocaleTextDirection,
  getLocaleWeekInfo,
  instantFromDate,
  instantFromEpochMilliseconds,
  intersectIntervals,
  intervalContains,
  intervalsOverlap,
  isValidDate,
  weekdayFromIsoNumber,
} from '../src/index'

const at = instantFromEpochMilliseconds

describe('instants', () => {
  it('converts Dates without retaining or mutating them', () => {
    const input = new Date('2024-03-01T00:00:00Z')
    const instant = instantFromDate(input)
    input.setTime(0)
    expect(instant).toBe(Date.UTC(2024, 2, 1))
    const output = dateFromInstant(instant)
    expect(output).not.toBe(dateFromInstant(instant))
    output.setTime(0)
    expect(dateFromInstant(instant).getTime()).toBe(Date.UTC(2024, 2, 1))
  })

  it('rejects Invalid Date and non-Date values', () => {
    expect(() => instantFromDate(new Date(Number.NaN))).toThrow(InvalidDateError)
    expect(() => instantFromDate('2024-01-01' as unknown as Date, 'options.date')).toThrow(
      'options.date must be a valid Date instance.',
    )
    expect(isValidDate(new Date(Number.NaN))).toBe(false)
    expect(isValidDate(new Date(0))).toBe(true)
  })

  it('rejects values outside the Date range', () => {
    expect(() => instantFromEpochMilliseconds(8.64e15 + 1)).toThrow(DateRangeError)
    expect(() => instantFromEpochMilliseconds(0.5)).toThrow(DateRangeError)
    expect(instantFromEpochMilliseconds(-8.64e15)).toBe(-8.64e15)
  })
})

describe('intervals', () => {
  const a = createInterval(at(0), at(10))
  const adjacent = createInterval(at(10), at(20))
  const inside = createInterval(at(2), at(4))

  it('treats intervals as half-open', () => {
    expect(intervalsOverlap(a, adjacent)).toBe(false)
    expect(intervalContains(a, at(0))).toBe(true)
    expect(intervalContains(a, at(10))).toBe(false)
  })

  it('intersects overlapping intervals', () => {
    expect(intersectIntervals(a, inside)).toEqual(inside)
    expect(intersectIntervals(a, adjacent)).toBeUndefined()
    expect(intersectIntervals(createInterval(at(5), at(15)), a)).toEqual({ start: 5, end: 10 })
  })

  it('handles zero-duration intervals', () => {
    const point = createInterval(at(5), at(5))
    expect(intervalsOverlap(point, a)).toBe(true)
    expect(intervalsOverlap(createInterval(at(10), at(10)), a)).toBe(false)
    expect(intersectIntervals(point, a)).toEqual(point)
  })

  it('rejects reversed intervals', () => {
    expect(() => createInterval(at(10), at(0))).toThrow(DateRangeError)
  })
})

describe('locale info', () => {
  it('converts ISO weekday numbers to Sunday = 0', () => {
    expect(weekdayFromIsoNumber(7)).toBe(0)
    expect(weekdayFromIsoNumber(1)).toBe(1)
    expect(() => weekdayFromIsoNumber(0)).toThrow(RangeError)
  })

  it('reads week conventions from Intl when available', () => {
    const us = getLocaleWeekInfo('en-US')
    const de = getLocaleWeekInfo('de-DE')
    if (us === undefined || de === undefined) return
    expect(us.firstDay).toBe(0)
    expect(de.firstDay).toBe(1)
    expect([...de.weekend].sort()).toEqual([0, 6])
  })

  it('reports text direction', () => {
    const direction = getLocaleTextDirection('he-IL')
    if (direction === undefined) return
    expect(direction).toBe('rtl')
    expect(getLocaleTextDirection('en-US')).toBe('ltr')
  })
})
