import { monthViewFeature } from '@day-kit/core'
import { createGregorianDateEngine } from '@day-kit/core/temporal-gregorian'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'
import { agendaFeature } from './agenda-feature'

const dateEngine = createGregorianDateEngine()
const features = [monthViewFeature, agendaFeature] as const

export function AgendaCalendar(props: { readonly timeZone: string }): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
    agendaDays: 3, // the custom feature's own option, typed
    initialState: { view: 'agenda' },
  })
  // A union of both views' models, discriminated by `view`.
  const model = calendar.getViewModel()

  return (
    <div>
      <div className="toolbar">
        <h2>{model.view === 'agenda' ? 'Next three days' : calendar.getMonthModel().label}</h2>
        {calendar.getViews().map((view) => (
          <button
            key={view}
            type="button"
            aria-pressed={calendar.getView() === view}
            onClick={() => {
              calendar.setView(view)
            }}
          >
            {view}
          </button>
        ))}
        <button type="button" aria-label="Previous" onClick={calendar.previous}>
          ‹
        </button>
        <button type="button" aria-label="Next" onClick={calendar.next}>
          ›
        </button>
      </div>
      {model.view === 'agenda' ? (
        <ol className="agenda">
          {model.days.map((day) => (
            <li key={day.dayKey}>{day.label}</li>
          ))}
        </ol>
      ) : (
        <div className="days">
          {model.months[0]?.weeks.flatMap((week) =>
            week.days.map((day) => (
              <button
                key={day.id}
                type="button"
                data-today={day.isToday || undefined}
                data-outside={day.isOutsideMonth || undefined}
                onClick={() => {
                  calendar.batch(() => {
                    calendar.goToDate(day.date)
                    calendar.setView('agenda')
                  })
                }}
              >
                {day.label}
              </button>
            )),
          )}
        </div>
      )}
    </div>
  )
}
