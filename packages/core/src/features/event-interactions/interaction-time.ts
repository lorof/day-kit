import { instantFromEpochMilliseconds, type CalendarDate, type Instant } from '@day-kit/date-engine'
import type { CalendarContext } from '../../types/context-types'

const minute = 60_000
const dayMinutes = 24 * 60

/** The civil day (ISO calendar) that contains an instant. */
export function civilDay(context: CalendarContext, instant: Instant): CalendarDate {
  return context.engine.toCalendarDate(instant, context.getSettings().timeZone, 'iso8601')
}

export function dayStart(context: CalendarContext, day: CalendarDate): Instant {
  return context.engine.getDayStart(day, context.getSettings().timeZone).instant
}

/** The exclusive all-day end for an instant: a day start stays, otherwise the next day start. */
export function allDayEndFor(context: CalendarContext, instant: Instant): Instant {
  const day = civilDay(context, instant)
  const start = dayStart(context, day)
  return start === instant ? start : dayStart(context, context.engine.add(day, { days: 1 }))
}

/**
 * Resolves wall-clock minutes on a day. A repeated time resolves to the occurrence nearest to
 * `near`, so snapping inside the second 01:30 of a fall-back day stays in that occurrence.
 */
function resolveWallMinutes(
  context: CalendarContext,
  day: CalendarDate,
  minutes: number,
  near: number,
): Instant {
  const { engine } = context
  const { timeZone } = context.getSettings()
  if (minutes <= 0) return dayStart(context, day)
  if (minutes >= dayMinutes) return dayStart(context, engine.add(day, { days: 1 }))
  const local = engine.createLocalDateTime(day, {
    hour: Math.floor(minutes / 60),
    minute: minutes % 60,
  })
  const resolution = engine.resolveLocalDateTime(local, timeZone)
  if (resolution.kind === 'unique') return resolution.instant
  if (resolution.kind === 'nonexistent') return resolution.later
  return Math.abs(resolution.earlier - near) <= Math.abs(resolution.later - near)
    ? resolution.earlier
    : resolution.later
}

/** Snaps an instant to the nearest multiple of `snapMinutes` after local midnight. */
export function snapInstant(
  context: CalendarContext,
  instant: Instant,
  snapMinutes: number,
): Instant {
  const { timeZone } = context.getSettings()
  const fields = context.engine.toZonedFields(instant, timeZone, 'iso8601')
  const { hour, minute: minuteOfHour, second, millisecond } = fields.time
  const minutes = hour * 60 + minuteOfHour + (second * 1000 + millisecond) / minute
  const snapped = Math.round(minutes / snapMinutes) * snapMinutes
  return resolveWallMinutes(context, fields.date, snapped, instant)
}

/** Shifts by calendar days keeping the local wall-clock time (09:00 stays 09:00 across DST). */
export function shiftByDays(context: CalendarContext, instant: Instant, days: number): Instant {
  if (days === 0) return instant
  const { engine } = context
  const { timeZone } = context.getSettings()
  const fields = engine.toZonedFields(instant, timeZone, 'iso8601')
  const target = engine.add(fields.date, { days })
  return engine.toInstant(engine.createLocalDateTime(target, fields.time), timeZone, 'compatible')
}

/** Adds elapsed minutes; fractional minutes (e.g. pointer offsets) round to the millisecond. */
export function addMinutes(instant: Instant, minutes: number): Instant {
  return instantFromEpochMilliseconds(instant + Math.round(minutes * minute))
}
