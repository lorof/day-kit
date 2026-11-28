// International calendar: every calendar system selectable at runtime (full engine).
import { createCalendar, monthViewFeature, type CalendarSystem } from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'

const dateEngine = createTemporalDateEngine()
export function monthLabel(calendarSystem: CalendarSystem): string {
  return createCalendar({
    dateEngine,
    features: [monthViewFeature],
    calendarSystem,
  }).getMonthModel().label
}
export const systems: readonly CalendarSystem[] = dateEngine.getSupportedCalendarSystems()
