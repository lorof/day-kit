import { monthPickerViewFeature, yearsViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'

const dateEngine = createGregorianDateEngine()
const features = [monthPickerViewFeature, yearsViewFeature] as const

/** Pick a month; the year label opens a page of years to jump through. */
export function MonthYearPicker(props: {
  readonly timeZone: string
  readonly onChange: (month: Date | null) => void
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
    initialState: { view: 'month-picker' },
    selectionMode: 'single',
    selectionGranularity: 'month', // a selected value is the first day of its month
    onSelectionChange: props.onChange,
  })
  const model = calendar.getViewModel()

  const toolbar = (title: ReactNode) => (
    <div className="toolbar">
      <h2>{title}</h2>
      <button type="button" aria-label="Previous" onClick={calendar.previous}>
        ‹
      </button>
      <button type="button" aria-label="Next" onClick={calendar.next}>
        ›
      </button>
    </div>
  )

  if (model.view === 'years') {
    return (
      <div>
        {toolbar(model.label)}
        <div className="periods">
          {model.years.map((year) => (
            <button
              key={year.id}
              type="button"
              data-today={year.isCurrent || undefined}
              onClick={() => {
                calendar.batch(() => {
                  year.goTo()
                  calendar.setView('month-picker')
                })
              }}
            >
              {year.label}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div>
      {toolbar(
        <button
          type="button"
          className="title"
          onClick={() => {
            calendar.setView('years')
          }}
        >
          {model.year.label}
        </button>,
      )}
      <div className="periods">
        {model.months.map((month) => (
          <button
            key={month.id}
            type="button"
            aria-pressed={month.isSelected}
            data-today={month.isCurrent || undefined}
            onClick={month.select}
          >
            {month.shortLabel}
          </button>
        ))}
      </div>
    </div>
  )
}
