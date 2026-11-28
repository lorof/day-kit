import { instantFromDate, type CalendarContext } from '@day-kit/core'

/**
 * Converts Dates to civil-day numbers and back, through the calendar's engine: a whole number per
 * civil day in the configured time zone, plus the fraction of that day's real length. Lags and
 * shifts in these units are DST-safe (one day is one civil day, 23 or 25 hours).
 */
export interface DayNumbers {
  readonly toDays: (date: Date) => number
  readonly toDate: (days: number) => Date
}

export function createDayNumbers(context: CalendarContext): DayNumbers {
  const { engine } = context
  const { timeZone } = context.getSettings()
  const origin = engine.fromIsoDate({ year: 1970, month: 1, day: 1 }, 'iso8601')
  const dayBounds = (index: number) => {
    const day = engine.add(origin, { days: index })
    return {
      start: engine.getDayStart(day, timeZone).instant,
      end: engine.getDayStart(engine.add(day, { days: 1 }), timeZone).instant,
    }
  }
  return {
    toDays(date) {
      const instant = instantFromDate(date)
      const day = engine.toCalendarDate(instant, timeZone, 'iso8601')
      const index = engine.until(origin, day, 'days')
      const { start, end } = dayBounds(index)
      return index + (instant - start) / (end - start)
    },
    toDate(days) {
      const index = Math.floor(days)
      const { start, end } = dayBounds(index)
      return new Date(Math.round(start + (days - index) * (end - start)))
    },
  }
}
