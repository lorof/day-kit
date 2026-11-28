import { createCalendar, monthViewFeature, yearViewFeature } from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'

// The full engine ships all 16 calendar systems.
const dateEngine = createTemporalDateEngine()

/** The Hebrew year that contains `date`, with its months in order (13 in a leap year). */
export function hebrewYearOverview(date: Date): { title: string; months: string[] } {
  const calendar = createCalendar({
    dateEngine,
    features: [monthViewFeature, yearViewFeature],
    calendarSystem: 'hebrew',
    locale: 'he-IL',
    timeZone: 'Asia/Jerusalem',
    initialState: { date, view: 'year' },
  })
  const { year, months } = calendar.getYearModel()
  return { title: year.label, months: months.map((month) => month.monthLabel) }
}
