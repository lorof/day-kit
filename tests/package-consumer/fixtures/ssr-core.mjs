// Node (SSR) usage of the installed packages: ESM imports, engine entrypoints, Date-only API.
import assert from 'node:assert/strict'
import {
  createCalendar,
  monthViewFeature,
  yearViewFeature,
  knownCalendarSystems,
} from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'

const dateEngine = createTemporalDateEngine()
const calendar = createCalendar({
  dateEngine,
  features: [monthViewFeature, yearViewFeature],
  calendarSystem: 'hebrew',
  locale: 'en',
  timeZone: 'Asia/Jerusalem',
  clock: { now: () => new Date('2024-03-01T12:00:00Z') },
  initialState: { date: new Date('2024-03-01T12:00:00Z'), view: 'year' },
})
const year = calendar.getYearModel()
assert.equal(year.months.length, 13)
assert.equal(year.months[5]?.monthCode, 'M05L')
assert.ok(calendar.getDate() instanceof Date)
assert.equal(dateEngine.getSupportedCalendarSystems().length, knownCalendarSystems.length)
assert.equal(globalThis.Temporal === undefined || typeof globalThis.Temporal === 'object', true)
console.log('ssr-core: ok', year.year.label, year.months.map((month) => month.monthCode).join(' '))
