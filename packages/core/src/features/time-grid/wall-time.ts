import { CalendarConfigurationError } from '@day-kit/date-engine'

const timePattern = /^(\d{2}):(\d{2})$/

/** Parses `HH:MM` into minutes after midnight. `24:00` is allowed as an end time. */
export function parseWallTime(value: string, label: string): number {
  const match = timePattern.exec(value)
  const hours = Number(match?.[1])
  const minutes = Number(match?.[2])
  const total = hours * 60 + minutes
  if (match === null || minutes > 59 || total > 24 * 60) {
    throw new CalendarConfigurationError(
      `${label} must be a wall-clock time "HH:MM" between 00:00 and 24:00.`,
    )
  }
  return total
}

export function toWallClock(minutes: number): { hour: number; minute: number } {
  return { hour: Math.floor(minutes / 60), minute: minutes % 60 }
}
