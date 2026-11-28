import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import {
  createCalendar,
  eventsFeature,
  monthViewFeature,
  type CalendarEvent,
  type CalendarSystem,
} from '../src/index'
import { engine } from './helpers'

const features = [monthViewFeature, eventsFeature()] as const
const base = Date.UTC(2024, 2, 1)
const hour = 3_600_000

const eventArbitrary = fc
  .record({
    offsetHours: fc.integer({ min: -48, max: 24 * 40 }),
    lengthHours: fc.integer({ min: 0, max: 24 * 5 }),
    allDay: fc.boolean(),
  })
  .map(({ offsetHours, lengthHours, allDay }) => ({
    start: new Date(base + offsetHours * hour),
    end: new Date(base + (offsetHours + lengthHours) * hour),
    allDay,
  }))

const events = fc
  .array(eventArbitrary, { maxLength: 25 })
  .map((list): CalendarEvent[] => list.map((event, index) => ({ id: `e${index}`, ...event })))

const zones = fc.constantFrom('UTC', 'America/New_York', 'Asia/Kathmandu', 'Australia/Lord_Howe')
const calendars = fc.constantFrom<CalendarSystem>('gregory', 'hebrew', 'persian', 'chinese')

describe('event properties', () => {
  it('queries match a brute-force intersection and segments tile the clipped intervals', () => {
    fc.assert(
      fc.property(
        events,
        zones,
        calendars,
        fc.integer({ min: 0, max: 30 }),
        fc.integer({ min: 1, max: 10 }),
        (list, timeZone, calendarSystem, startDay, days) => {
          const calendar = createCalendar({
            dateEngine: engine,
            features,
            events: list,
            timeZone,
            calendarSystem,
          })
          const range = {
            start: new Date(base + startDay * 24 * hour),
            end: new Date(base + (startDay + days) * 24 * hour),
          }
          const rangeStart = range.start.getTime()
          const rangeEnd = range.end.getTime()

          const expected = calendar
            .getEvents()
            .filter((event) => {
              const start = event.start.getTime()
              const end = event.end.getTime()
              return start === end
                ? start >= rangeStart && start < rangeEnd
                : start < rangeEnd && end > rangeStart
            })
            .map((event) => event.id)
          expect(calendar.getEventsInRange(range).map((event) => event.id)).toEqual(expected)

          const daily = calendar.getDailyEventSegments(range).flatMap((entry) => entry.segments)
          for (const event of calendar.getEventsInRange(range)) {
            const parts = daily.filter((segment) => segment.event.id === event.id)
            const clippedStart = Math.max(event.start.getTime(), rangeStart)
            const clippedEnd = Math.min(event.end.getTime(), rangeEnd)
            if (event.durationMinutes === 0) {
              expect(parts).toHaveLength(1)
              continue
            }
            let cursor = clippedStart
            for (const part of parts) {
              expect(part.start.getTime()).toBe(cursor)
              expect(part.end.getTime()).toBeGreaterThan(part.start.getTime())
              expect(part.start.getTime()).toBeGreaterThanOrEqual(rangeStart)
              expect(part.end.getTime()).toBeLessThanOrEqual(rangeEnd)
              cursor = part.end.getTime()
            }
            expect(cursor).toBe(clippedEnd)
          }
        },
      ),
      { seed: 20261128, numRuns: 150 },
    )
  })
})
