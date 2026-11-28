// Minimal date picker: month view, selection and navigation with the Gregorian-only engine.
import { createCalendar, monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'

const calendar = createCalendar({
  dateEngine: createGregorianDateEngine(),
  features: [monthViewFeature],
  selectionMode: 'single',
})
calendar.next()
export const label: string = calendar.getMonthModel().label
