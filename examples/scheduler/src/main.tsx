import { StrictMode, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { WeekScheduler, type Appointment } from './week-scheduler'
import './styles.css'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

function at(dayOffset: number, hour: number): Date {
  const date = new Date()
  date.setDate(date.getDate() - date.getDay() + dayOffset)
  date.setHours(hour, 0, 0, 0)
  return date
}

const initialEvents: Appointment[] = [
  { id: '1', title: 'Standup', startsAt: at(1, 9), endsAt: at(1, 10), allDay: false },
  { id: '2', title: 'Design review', startsAt: at(2, 11), endsAt: at(2, 13), allDay: false },
  { id: '3', title: 'Lunch', startsAt: at(2, 12), endsAt: at(2, 13), allDay: false },
  { id: '4', title: 'Offsite', startsAt: at(3, 0), endsAt: at(5, 0), allDay: true },
]

function App(): ReactNode {
  const [events, setEvents] = useState(initialEvents)
  return (
    <>
      <p className="note">
        Click an empty slot to add an event, or an event to move it a day later.
      </p>
      <WeekScheduler
        events={events}
        timeZone={timeZone}
        // The calendar only proposes; the app decides what to store.
        onEventChange={(change) => {
          setEvents((current) =>
            current.map((event) =>
              event.id === change.eventId
                ? { ...event, startsAt: change.proposed.start, endsAt: change.proposed.end }
                : event,
            ),
          )
        }}
        onEventCreate={(draft) => {
          setEvents((current) => [
            ...current,
            {
              id: crypto.randomUUID(),
              title: 'New event',
              startsAt: draft.start,
              endsAt: draft.end,
              allDay: draft.allDay,
            },
          ])
        }}
      />
    </>
  )
}

const root = document.getElementById('root')
if (root !== null) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
