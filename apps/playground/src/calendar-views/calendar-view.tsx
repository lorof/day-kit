import type { ReactNode } from 'react'
import type { PlaygroundCalendar } from '../utils/calendar-setup'
import { cn } from '../utils/cn'
import { AgendaView } from './agenda-view'
import { MonthEventsView } from './month-events-view'
import { MonthGrid } from './month-grid'
import { MonthPickerView, YearsView } from './period-views'
import { TimeGridView } from './time-grid-view'

/** Renders the active view model; the discriminated union decides the renderer. */
export function CalendarView(props: {
  readonly calendar: PlaygroundCalendar
  readonly eventsEnabled: boolean
  readonly fitLanes: boolean
}): ReactNode {
  const { calendar } = props
  const model = calendar.getViewModel()
  switch (model.view) {
    case 'day':
      return <TimeGridView calendar={calendar} days={[model.day]} />
    case 'week':
      return <TimeGridView calendar={calendar} days={model.week.days} />
    case 'month':
      if (props.eventsEnabled)
        return (
          <MonthEventsView calendar={calendar} months={model.months} fitLanes={props.fitLanes} />
        )
      return (
        <div className={cn('grid gap-8', model.months.length > 1 && 'md:grid-cols-2')}>
          {model.months.map((month) => (
            <section key={month.id}>
              {model.months.length > 1 ? (
                <h3 className="mb-2 text-sm font-semibold">{month.label}</h3>
              ) : null}
              <MonthGrid calendar={calendar} month={month} />
            </section>
          ))}
        </div>
      )
    case 'month-picker':
      return <MonthPickerView calendar={calendar} model={model} />
    case 'year':
      return (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-6">
          {model.months.map((month) => (
            <section key={month.id} className="text-[11px]">
              <h3 className="mb-1 text-sm font-semibold">
                {month.monthLabel}
                {month.isLeapMonth ? <span className="ms-1 text-amber-600"> · leap</span> : null}
              </h3>
              <MonthGrid calendar={calendar} month={month} />
            </section>
          ))}
        </div>
      )
    case 'years':
      return <YearsView calendar={calendar} model={model} />
    case 'agenda':
      return <AgendaView calendar={calendar} model={model} />
  }
}
