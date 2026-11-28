// Proof that temporal-polyfill can be excluded: core with a custom engine and no Temporal import.
// The stub is never executed; the bundle must not contain polyfill code.
import { createCalendar, monthViewFeature, type DateEngine } from '@day-kit/core'

const notImplemented = (): never => {
  throw new Error('stub engine')
}

export const stubEngine: DateEngine = {
  name: 'stub',
  getSupportedCalendarSystems: notImplemented,
  isCalendarSystemSupported: notImplemented,
  requireCalendarSystem: notImplemented,
  isFormattingSupported: notImplemented,
  canonicalizeTimeZone: notImplemented,
  now: notImplemented,
  toCalendarDate: notImplemented,
  getDayStart: notImplemented,
  toZonedFields: notImplemented,
  getOffsetMilliseconds: notImplemented,
  createDate: notImplemented,
  fromIsoDate: notImplemented,
  toIsoDate: notImplemented,
  withCalendar: notImplemented,
  getCalendarSystem: notImplemented,
  toKey: notImplemented,
  getDateFields: notImplemented,
  getIsoWeek: notImplemented,
  add: notImplemented,
  with: notImplemented,
  until: notImplemented,
  compare: notImplemented,
  equals: notImplemented,
  startOfWeek: notImplemented,
  startOfMonth: notImplemented,
  startOfYear: notImplemented,
  getPeriod: notImplemented,
  getWeekPeriod: notImplemented,
  getMonthsOfYear: notImplemented,
  createLocalDateTime: notImplemented,
  resolveLocalDateTime: notImplemented,
  toInstant: notImplemented,
  getTimeZoneTransitions: notImplemented,
  createCalendarDateFormatter: notImplemented,
  createInstantFormatter: notImplemented,
}

export const create = (): unknown =>
  createCalendar({ dateEngine: stubEngine, features: [monthViewFeature] })
