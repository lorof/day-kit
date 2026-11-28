import { createCalendar, monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'

// Or createTemporalDateEngine() from '@day-kit/core/temporal' for all 16 calendar systems.
const dateEngine = createGregorianDateEngine()

export const calendar = createCalendar({
  dateEngine,
  features: [monthViewFeature],
  locale: 'de-DE',
  timeZone: 'Europe/Berlin',
  selectionMode: 'range',
})

/** Plain data: weeks of day cells with labels, flags and `select()`. */
export function render(): string[][] {
  return calendar
    .getMonthModel()
    .weeks.map((week) => week.days.map((day) => (day.isInRange ? `[${day.label}]` : day.label)))
}

// Any UI layer: re-render on changes.
export const unsubscribe = calendar.subscribe(() => {
  render()
})
