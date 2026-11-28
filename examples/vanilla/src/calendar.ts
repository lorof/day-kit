import { createCalendar, monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'

// Or createTemporalDateEngine() from '@day-kit/core/temporal' for all 16 calendar systems.
const dateEngine = createGregorianDateEngine()

/** A range picker with no framework: the models are plain data, rendered with the DOM API. */
export function mountRangePicker(root: HTMLElement, timeZone: string): () => void {
  const calendar = createCalendar({
    dateEngine,
    features: [monthViewFeature],
    locale: 'de-DE',
    timeZone,
    selectionMode: 'range',
  })

  function button(label: string, onClick: () => void): HTMLButtonElement {
    const element = document.createElement('button')
    element.type = 'button'
    element.textContent = label
    element.addEventListener('click', onClick)
    return element
  }

  function render(): void {
    const month = calendar.getMonthModel()
    const toolbar = document.createElement('div')
    toolbar.className = 'toolbar'
    const title = document.createElement('h2')
    title.textContent = month.label
    toolbar.append(title, button('‹', calendar.previous), button('›', calendar.next))

    const weekdays = document.createElement('div')
    weekdays.className = 'weekdays'
    for (const weekday of month.weekdays) {
      const label = document.createElement('div')
      label.textContent = weekday.shortLabel
      weekdays.append(label)
    }

    const days = document.createElement('div')
    days.className = 'days'
    for (const day of month.weeks.flatMap((week) => week.days)) {
      const cell = button(day.label, day.select)
      cell.setAttribute('aria-label', day.fullLabel)
      if (day.isOutsideMonth) cell.dataset['outside'] = ''
      if (day.isToday) cell.dataset['today'] = ''
      if (day.isInRange) cell.dataset['inRange'] = ''
      if (day.isRangeStart || day.isRangeEnd) cell.dataset['rangeEdge'] = ''
      days.append(cell)
    }
    root.replaceChildren(toolbar, weekdays, days)
  }

  render()
  // Every state change (navigation, selection) notifies once.
  return calendar.subscribe(render)
}
