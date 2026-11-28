import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  instantFromEpochMilliseconds,
  knownCalendarSystems,
  type CalendarSystem,
  type Weekday,
} from '../src/index'
import { createTemporalDateEngine } from '../src/temporal/full-engine'
import { timeZonesUnderTest } from './conformance/reference-data'

const engine = createTemporalDateEngine()
const seed = 20261128

// 1800-01-01 .. 2200-01-01
const instantArbitrary = fc
  .integer({ min: -5_364_662_400_000, max: 7_258_118_400_000 })
  .map(instantFromEpochMilliseconds)
const calendarArbitrary = fc.constantFrom<CalendarSystem>(...knownCalendarSystems)
const timeZoneArbitrary = fc.constantFrom(...timeZonesUnderTest)

const runs = { seed, numRuns: 300 }

describe('date engine properties', () => {
  it('day periods are ordered, contiguous and contain the instant', () => {
    fc.assert(
      fc.property(
        instantArbitrary,
        calendarArbitrary,
        timeZoneArbitrary,
        (instant, calendar, zone) => {
          const date = engine.toCalendarDate(instant, zone, calendar)
          const day = engine.getPeriod(date, 'day')
          const start = engine.getDayStart(day.start, zone)
          const end = engine.getDayStart(day.end, zone)
          expect(start.instant).toBeLessThanOrEqual(instant)
          expect(end.instant).toBeGreaterThan(instant)
          expect(engine.getPeriod(day.end, 'day').start).toEqual(day.end)
        },
      ),
      runs,
    )
  })

  it('civil day round-trips through its start instant unless skipped', () => {
    fc.assert(
      fc.property(
        instantArbitrary,
        calendarArbitrary,
        timeZoneArbitrary,
        (instant, calendar, zone) => {
          const date = engine.toCalendarDate(instant, zone, calendar)
          const start = engine.getDayStart(date, zone)
          expect(start.isSkipped).toBe(false)
          expect(engine.equals(engine.toCalendarDate(start.instant, zone, calendar), date)).toBe(
            true,
          )
        },
      ),
      runs,
    )
  })

  it('months of a year cover the year without gaps or duplicates', () => {
    fc.assert(
      fc.property(instantArbitrary, calendarArbitrary, (instant, calendar) => {
        const date = engine.toCalendarDate(instant, 'UTC', calendar)
        const year = engine.getPeriod(date, 'year')
        const months = engine.getMonthsOfYear(date)
        const keys = new Set(months.map(engine.toKey))
        expect(keys.size).toBe(months.length)
        expect(months.length).toBe(engine.getDateFields(date).monthsInYear)
        const total = months.reduce(
          (sum, month) => sum + engine.getDateFields(month).daysInMonth,
          0,
        )
        expect(total).toBe(engine.until(year.start, year.end, 'days'))
        const containing = months.filter(
          (month) =>
            engine.compare(month, date) <= 0 &&
            engine.compare(engine.getPeriod(month, 'month').end, date) > 0,
        )
        expect(containing).toHaveLength(1)
      }),
      { seed, numRuns: 150 },
    )
  })

  it('calendar conversion preserves the absolute date', () => {
    fc.assert(
      fc.property(instantArbitrary, calendarArbitrary, calendarArbitrary, (instant, from, to) => {
        const date = engine.toCalendarDate(instant, 'UTC', from)
        const converted = engine.withCalendar(date, to)
        expect(engine.toIsoDate(converted)).toEqual(engine.toIsoDate(date))
        expect(engine.compare(converted, date)).toBe(0)
        expect(engine.getCalendarSystem(converted)).toBe(to)
      }),
      runs,
    )
  })

  it('week periods contain the date and span daysInWeek days', () => {
    fc.assert(
      fc.property(
        instantArbitrary,
        calendarArbitrary,
        fc.constantFrom<Weekday>(0, 1, 2, 3, 4, 5, 6),
        (instant, calendar, weekStartsOn) => {
          const date = engine.toCalendarDate(instant, 'UTC', calendar)
          const week = engine.getWeekPeriod(date, weekStartsOn)
          expect(engine.getDateFields(week.start).dayOfWeek).toBe(weekStartsOn)
          expect(engine.compare(week.start, date)).toBeLessThanOrEqual(0)
          expect(engine.compare(week.end, date)).toBe(1)
          expect(engine.until(week.start, week.end, 'days')).toBe(
            engine.getDateFields(date).daysInWeek,
          )
        },
      ),
      runs,
    )
  })

  it('transitions are ordered and change the offset', () => {
    fc.assert(
      fc.property(instantArbitrary, timeZoneArbitrary, (start, zone) => {
        const end = instantFromEpochMilliseconds(start + 2 * 365 * 86_400_000)
        const transitions = engine.getTimeZoneTransitions(zone, start, end)
        let previous = start - 1
        for (const transition of transitions) {
          expect(transition).toBeGreaterThan(previous)
          expect(transition).toBeLessThan(end)
          const before = engine.getOffsetMilliseconds(
            instantFromEpochMilliseconds(transition - 1),
            zone,
          )
          const after = engine.getOffsetMilliseconds(transition, zone)
          expect(after).not.toBe(before)
          previous = transition
        }
      }),
      { seed, numRuns: 100 },
    )
  })
})
