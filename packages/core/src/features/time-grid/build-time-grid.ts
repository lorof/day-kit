import {
  dateFromInstant,
  instantFromEpochMilliseconds,
  type CalendarDate,
  type Disambiguation,
  type Instant,
} from '@day-kit/date-engine'
import type { CalendarContext } from '../../types/context-types'
import type { TimeGridColumn, TimeSlot } from './time-grid-types'
import { toWallClock } from './wall-time'

export interface TimeGridSettings {
  readonly slotDurationMinutes: number
  readonly startMinutes: number
  readonly endMinutes: number
  readonly disambiguation: Disambiguation
}

const minute = 60_000
const dayMinutes = 24 * 60

/** Resolves a wall-clock time on `day`; midnight resolves to the start of the civil day. */
function resolveWallTime(
  context: CalendarContext,
  day: CalendarDate,
  minutes: number,
  disambiguation: Disambiguation,
): Instant {
  const { engine } = context
  const { timeZone } = context.getSettings()
  if (minutes === 0) return engine.getDayStart(day, timeZone).instant
  if (minutes === dayMinutes)
    return engine.getDayStart(engine.add(day, { days: 1 }), timeZone).instant
  const local = engine.createLocalDateTime(day, toWallClock(minutes))
  return engine.toInstant(local, timeZone, disambiguation)
}

/** Every instant at which a wall-clock grid point occurs: none in a gap, two when repeated. */
function gridPointInstants(
  context: CalendarContext,
  day: CalendarDate,
  minutes: number,
): readonly Instant[] {
  const { engine } = context
  const { timeZone } = context.getSettings()
  if (minutes === 0) return [engine.getDayStart(day, timeZone).instant]
  const resolution = engine.resolveLocalDateTime(
    engine.createLocalDateTime(day, toWallClock(minutes)),
    timeZone,
  )
  if (resolution.kind === 'unique') return [resolution.instant]
  if (resolution.kind === 'repeated') return [resolution.earlier, resolution.later]
  return []
}

function isRepeatedWallTime(context: CalendarContext, instant: Instant): boolean {
  const { engine } = context
  const { timeZone, calendarSystem } = context.getSettings()
  const fields = engine.toZonedFields(instant, timeZone, calendarSystem)
  const local = engine.createLocalDateTime(fields.date, fields.time)
  return engine.resolveLocalDateTime(local, timeZone).kind === 'repeated'
}

/**
 * Builds the time-grid column of one civil day (design decision: DST and time slots). Boundaries are the possible instants of
 * every wall-clock grid point plus time-zone transitions, so repeated hours yield distinct slots,
 * nonexistent times yield none, and the grid stays aligned to the wall clock after a transition.
 */
export function buildTimeGridColumn(
  context: CalendarContext,
  day: CalendarDate,
  settings: TimeGridSettings,
): TimeGridColumn {
  const { engine } = context
  const { timeZone, calendarSystem } = context.getSettings()
  const dayKey = engine.toKey(day)
  const gridStart = resolveWallTime(context, day, settings.startMinutes, settings.disambiguation)
  const gridEnd = resolveWallTime(context, day, settings.endMinutes, settings.disambiguation)

  const boundaries = new Set<number>([gridStart, gridEnd])
  for (
    let minutes = settings.startMinutes;
    minutes < settings.endMinutes;
    minutes += settings.slotDurationMinutes
  ) {
    for (const instant of gridPointInstants(context, day, minutes)) boundaries.add(instant)
  }
  const transitions =
    gridEnd > gridStart ? engine.getTimeZoneTransitions(timeZone, gridStart, gridEnd) : []
  for (const transition of transitions) boundaries.add(transition)

  const sorted = [...boundaries]
    .filter((value) => value >= gridStart && value <= gridEnd)
    .sort((a, b) => a - b)
  const slots: TimeSlot[] = []
  for (let index = 0; index + 1 < sorted.length; index++) {
    const startValue = sorted[index]
    const endValue = sorted[index + 1]
    if (startValue === undefined || endValue === undefined) continue
    const start = instantFromEpochMilliseconds(startValue)
    const durationMinutes = (endValue - startValue) / minute
    const { time } = engine.toZonedFields(start, timeZone, calendarSystem)
    slots.push({
      id: `${dayKey}@${startValue}`,
      dayKey,
      start: dateFromInstant(start),
      end: dateFromInstant(instantFromEpochMilliseconds(endValue)),
      durationMinutes,
      offsetMinutes: (startValue - gridStart) / minute,
      wallClock: { hour: time.hour, minute: time.minute },
      label: context.formatInstant(start, { hour: 'numeric', minute: '2-digit' }),
      isRepeated: isRepeatedWallTime(context, start),
      isShortened: durationMinutes < settings.slotDurationMinutes,
      isLengthened: durationMinutes > settings.slotDurationMinutes,
    })
  }

  return {
    id: `time-grid:${dayKey}`,
    dayKey,
    date: context.getDayDate(day).date,
    start: dateFromInstant(gridStart),
    end: dateFromInstant(gridEnd),
    durationMinutes: (gridEnd - gridStart) / minute,
    slots,
    transitions: transitions.map(dateFromInstant),
  }
}
