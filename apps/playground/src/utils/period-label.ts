import type { PlaygroundCalendar } from './calendar-setup'

/** The label of the active period, taken from the view model (never computed in the app). */
export function periodLabel(calendar: PlaygroundCalendar): string {
  const model = calendar.getViewModel()
  switch (model.view) {
    case 'day':
      return model.day.fullLabel
    case 'week':
      return model.week.label
    case 'month':
      return model.months.map((month) => month.label).join(' – ')
    case 'month-picker':
    case 'year':
      return model.year.label
    case 'years':
      return model.label
    case 'agenda':
      return `${model.days[0]?.label ?? ''} – ${model.days.at(-1)?.label ?? ''}`
  }
}
