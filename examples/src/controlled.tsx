import { monthViewFeature, weekViewFeature, type CalendarCoreState } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import { useState, type ReactNode } from 'react'

const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature, weekViewFeature] as const

type View = 'month' | 'week'

/** The app owns `date` and `view`; the calendar proposes changes through `onStateChange`. */
export function ControlledCalendar(props: { readonly initialDate: Date }): ReactNode {
  const [state, setState] = useState<CalendarCoreState<View>>({
    date: props.initialDate,
    view: 'month',
  })
  const calendar = useCalendar({
    dateEngine,
    features,
    timeZone: 'UTC',
    state,
    onStateChange: (next) => {
      setState({ date: next.date, view: next.view })
    },
  })

  // `getViewModel()` is a union of the installed views' models, discriminated by `view`.
  const model = calendar.getViewModel()
  const title = model.view === 'week' ? model.week.label : calendar.getMonthModel().label

  return (
    <div>
      <h2>{title}</h2>
      <button type="button" onClick={calendar.next}>
        Next
      </button>
      <button
        type="button"
        onClick={() => {
          setState((current) => ({ ...current, view: current.view === 'month' ? 'week' : 'month' }))
        }}
      >
        Toggle view
      </button>
    </div>
  )
}
