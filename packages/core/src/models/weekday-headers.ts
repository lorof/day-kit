import type { Weekday } from '@day-kit/date-engine'
import type { CalendarContext } from '../types/context-types'
import type { WeekdayHeader } from '../types/model-types'

/** A known Sunday (ISO 2001-01-07) used only to obtain localized weekday names. */
const referenceSunday = { year: 2001, month: 1, day: 7 } as const

function weekdayAt(weekStartsOn: Weekday, offset: number): Weekday {
  const weekdays: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6]
  return weekdays[(weekStartsOn + offset) % 7] ?? weekStartsOn
}

/** Localized weekday headers in display order, starting at `weekStartsOn`. */
export function getWeekdayHeaders(context: CalendarContext): readonly WeekdayHeader[] {
  const settings = context.getSettings()
  return context.memo('weekday-headers', [settings], () => {
    const { engine } = context
    const sunday = engine.fromIsoDate(referenceSunday, settings.calendarSystem)
    return Array.from({ length: 7 }, (_, offset): WeekdayHeader => {
      const weekday = weekdayAt(settings.weekStartsOn, offset)
      const day = engine.add(sunday, { days: weekday })
      return {
        weekday,
        isWeekend: settings.weekendDays.includes(weekday),
        narrowLabel: context.formatDate(day, { weekday: 'narrow' }),
        shortLabel: context.formatDate(day, { weekday: 'short' }),
        longLabel: context.formatDate(day, { weekday: 'long' }),
      }
    })
  })
}
