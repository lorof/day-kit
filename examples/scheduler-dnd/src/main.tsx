import { StrictMode, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { WeekSchedulerDnd, type Appointment } from './week-scheduler-dnd'
import './styles.css'

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

function at(dayOffset: number, hour: number): Date {
  const date = new Date()
  date.setDate(date.getDate() - date.getDay() + dayOffset)
  date.setHours(hour, 0, 0, 0)
  return date
}

const initialEvents: Appointment[] = [
  { id: '1', title: 'Standup', startsAt: at(1, 9), endsAt: at(1, 10) },
  { id: '2', title: 'Design review', startsAt: at(2, 11), endsAt: at(2, 13) },
  { id: '3', title: 'Lunch', startsAt: at(2, 12), endsAt: at(2, 13) },
  { id: '4', title: 'Planning', startsAt: at(4, 14), endsAt: at(4, 16) },
]

function App(): ReactNode {
  const [events, setEvents] = useState(initialEvents)
  return (
    <>
      <p className="note">
        Drag an event to move it, drag its bottom edge to resize it. Moves snap to 15 minutes;
        events longer than 3 hours are rejected.
      </p>
      <WeekSchedulerDnd
        events={events}
        timeZone={timeZone}
        onEventChange={(change) => {
          setEvents((current) =>
            current.map((event) =>
              event.id === change.eventId
                ? { ...event, startsAt: change.proposed.start, endsAt: change.proposed.end }
                : event,
            ),
          )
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
