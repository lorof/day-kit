import type { ReactNode } from 'react'
import { EventChip } from '../components/event-chip'
import type { AgendaModel } from '../utils/agenda-feature'
import type { PlaygroundCalendar } from '../utils/calendar-setup'
import { cn } from '../utils/cn'
import type { PlaygroundEvent } from '../utils/playground-event'

/** Renders the playground's custom `agenda` view, built with the public feature API. */
export function AgendaView(props: {
  readonly calendar: PlaygroundCalendar
  readonly model: AgendaModel<PlaygroundEvent>
}): ReactNode {
  const { calendar, model } = props
  const selectedEventId = calendar.getState().selectedEventId
  const time = (date: Date) => calendar.formatDateTime(date, { hour: 'numeric', minute: '2-digit' })
  return (
    <div
      className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800"
      dir={calendar.getLocalization().direction}
    >
      {model.days.map((day) => (
        <section key={day.dayKey} className="flex gap-4 py-3">
          <h3
            className={cn(
              'w-48 shrink-0 text-sm font-medium',
              day.isToday && 'text-sky-600 dark:text-sky-400',
            )}
          >
            {day.label}
          </h3>
          <ul className="flex flex-1 flex-col gap-1">
            {day.events.length === 0 ? <li className="text-sm text-zinc-400">No events</li> : null}
            {day.events.map((event) => (
              <li key={event.id}>
                <button
                  type="button"
                  className="w-full text-start"
                  onClick={() => {
                    calendar.selectEvent(event.id)
                    calendar.clickEvent(event.id)
                  }}
                >
                  <EventChip
                    event={event}
                    label={event.allDay ? 'all day' : `${time(event.start)} – ${time(event.end)}`}
                    isSelected={selectedEventId === event.id}
                  />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
