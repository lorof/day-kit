import { monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'

// Module scope: the engine and the feature list must be stable.
const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature] as const

export function DatePicker(props: { readonly onChange: (date: Date | null) => void }): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: 'America/New_York',
    selectionMode: 'single',
    onSelectionChange: props.onChange,
  })
  const month = calendar.getMonthModel()

  return (
    <div>
      <header>
        <button type="button" onClick={calendar.previous}>
          Previous
        </button>
        <h2>{month.label}</h2>
        <button type="button" onClick={calendar.next}>
          Next
        </button>
      </header>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)' }}>
        {month.weekdays.map((weekday) => (
          <div key={weekday.weekday}>{weekday.shortLabel}</div>
        ))}
        {month.weeks.flatMap((week) =>
          week.days.map((day) => (
            <button
              key={day.id}
              type="button"
              disabled={day.isDisabled}
              aria-label={day.fullLabel}
              aria-pressed={day.isSelected}
              data-today={day.isToday || undefined}
              data-outside={day.isOutsideMonth || undefined}
              onClick={day.select}
            >
              {day.label}
            </button>
          )),
        )}
      </div>
    </div>
  )
}
