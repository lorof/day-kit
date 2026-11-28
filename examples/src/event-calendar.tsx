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
  readonly onEventChange: (change: EventChangeProposal<Appointment>) => void
  readonly onEventCreate: (draft: EventCreateProposal) => void
}): ReactNode {
  const calendar = useCalendar({
    dateEngine,
    features,
    locale: 'en-US',
    timeZone: 'Asia/Tashkent',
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

  return (
    <div>
      <h2>{week.label}</h2>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${week.days.length}, 1fr)` }}>
        {allDay.placements
          .filter((placement) => !placement.isHidden)
          .map((placement) => (
            <div
              key={placement.segment.id}
              style={{
                gridColumn: `${placement.startColumn + 1} / span ${placement.columnSpan}`,
                gridRow: placement.lane + 1,
              }}
            >
              {placement.segment.event.original.title}
            </div>
          ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${week.days.length}, 1fr)` }}>
        {calendar.getTimeGrid().columns.map((column) => (
          <div
            key={column.id}
            style={{ position: 'relative', height: column.durationMinutes * pxPerMinute }}
          >
            {column.slots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                aria-label={`New event at ${slot.label}`}
                style={{
                  position: 'absolute',
                  top: slot.offsetMinutes * pxPerMinute,
                  height: slot.durationMinutes * pxPerMinute,
                  width: '100%',
                }}
                onClick={() => calendar.createEvent({ start: slot.start, end: slot.end })}
              />
            ))}
            {calendar.getTimedEventLayout(column).map((item) => (
              <button
                key={item.segment.id}
                type="button"
                style={{
                  position: 'absolute',
                  top: item.startOffsetMinutes * pxPerMinute,
                  height: item.durationMinutes * pxPerMinute,
                  left: `${(item.column / item.columnCount) * 100}%`,
                  width: `${(item.columnSpan / item.columnCount) * 100}%`,
                }}
                // A real app would drag here (see beginEventMove); a click moves it by a day.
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
