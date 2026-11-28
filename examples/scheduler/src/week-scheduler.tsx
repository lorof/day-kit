import {
  eventInteractionsFeature,
  eventLayoutFeature,
  eventsFeature,
  timeGridFeature,
  weekViewFeature,
  type EventChangeProposal,
  type EventCreateProposal,
} from '@day-kit/core'
import { createTemporalDateEngine } from '@day-kit/core/temporal'
import { useCalendar } from '@day-kit/react'
import type { ReactNode } from 'react'

/** Your own data shape: the calendar reads it through accessors and never mutates it. */
export interface Appointment {
  readonly id: string
  readonly title: string
  readonly startsAt: Date
  readonly endsAt: Date
  readonly allDay: boolean
}

const dateEngine = createTemporalDateEngine()
const appointments = eventsFeature<Appointment>()
const features = [
  weekViewFeature,
  timeGridFeature,
  appointments,
  eventLayoutFeature(appointments),
  eventInteractionsFeature(appointments),
] as const

const pxPerMinute = 1

export function WeekScheduler(props: {
  readonly events: readonly Appointment[]
  readonly timeZone: string
  readonly onEventChange: (change: EventChangeProposal<Appointment>) => void
  readonly onEventCreate: (draft: EventCreateProposal) => void
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: props.timeZone,
    initialState: { view: 'week' },
    events: props.events,
    getEventId: (event) => event.id,
    getEventStart: (event) => event.startsAt,
    getEventEnd: (event) => event.endsAt,
    getEventAllDay: (event) => event.allDay,
    slotDurationMinutes: 30,
    startTime: '08:00',
    endTime: '18:00',
    onEventChange: props.onEventChange,
    onEventCreate: props.onEventCreate,
  })
  const week = calendar.getWeekModel()
  const allDay = calendar.getRowEventLayout({ days: week.days, include: 'all-day' })
  // Localized weekday names from the model, never parsed out of a formatted date.
  const weekdays = calendar.getWeekdays()
  const columns = { gridTemplateColumns: `repeat(${week.days.length}, minmax(0, 1fr))` }

  return (
    <div className="scheduler">
      <div className="toolbar">
        <h2>{week.label}</h2>
        <button type="button" onClick={calendar.today}>
          Today
        </button>
        <button type="button" aria-label="Previous week" onClick={calendar.previous}>
          ‹
        </button>
        <button type="button" aria-label="Next week" onClick={calendar.next}>
          ›
        </button>
      </div>
      <div className="row" style={columns}>
        {week.days.map((day) => (
          <div key={day.id} className="day-header" data-today={day.isToday || undefined}>
            {weekdays.find((weekday) => weekday.weekday === day.fields.dayOfWeek)?.shortLabel}{' '}
            {day.label}
          </div>
        ))}
      </div>
      <div className="row all-day" style={columns}>
        {allDay.placements
          .filter((placement) => !placement.isHidden)
          .map((placement) => (
            <div
              key={placement.segment.id}
              className="event"
              style={{
                gridColumn: `${placement.startColumn + 1} / span ${placement.columnSpan}`,
                gridRow: placement.lane + 1,
              }}
            >
              {placement.segment.event.original.title}
            </div>
          ))}
      </div>
      <div className="row" style={columns}>
        {calendar.getTimeGrid().columns.map((column) => (
          <div
            key={column.id}
            className="column"
            style={{ height: column.durationMinutes * pxPerMinute }}
          >
            {column.slots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                className="slot"
                aria-label={`New event at ${slot.label}`}
                style={{
                  top: slot.offsetMinutes * pxPerMinute,
                  height: slot.durationMinutes * pxPerMinute,
                }}
                onClick={() => calendar.createEvent({ start: slot.start, end: slot.end })}
              />
            ))}
            {calendar.getTimedEventLayout(column).map((item) => (
              <button
                key={item.segment.id}
                type="button"
                className="event timed"
                style={{
                  top: item.startOffsetMinutes * pxPerMinute,
                  height: item.durationMinutes * pxPerMinute,
                  left: `${(item.column / item.columnCount) * 100}%`,
                  width: `${(item.columnSpan / item.columnCount) * 100}%`,
                }}
                // No drag and drop here: a click moves the event one day later.
                onClick={() => calendar.moveEventBy(item.segment.event.id, { days: 1 })}
              >
                {item.segment.event.original.title}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
